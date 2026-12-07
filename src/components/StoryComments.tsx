
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Heart, MessageCircle, Send, Trash2, X } from 'lucide-react';

interface CommentRow {
  id: string;
  series_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  author_username: string | null;
  created_at: string;
  is_deleted: boolean;
}

interface DisplayComment extends CommentRow {
  likesCount: number;
  likedByMe: boolean;
  replies: DisplayComment[];
}

interface StoryCommentsProps {
  seriesId: string;
  onClose: () => void;
}

const PAGE_SIZE = 20;

export default function StoryComments({
  seriesId,
  onClose,
}: StoryCommentsProps) {
  const [userId, setUserId] = useState<string | null>(null);
  const [comments, setComments] = useState<DisplayComment[]>([]);
  const [content, setContent] = useState('');
  const [replyTo, setReplyTo] = useState<CommentRow | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sending, setSending] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    supabase.auth.getUser().then(({ data }) => {
      if (active) setUserId(data.user?.id ?? null);
    });

    return () => {
      active = false;
    };
  }, []);

  const loadComments = useCallback(async (reset = false) => {
    if (!seriesId) return;

    if (reset) {
      setLoading(true);
      setError('');
    } else {
      setLoadingMore(true);
    }

    const from = reset ? 0 : comments.length;

    const { data: parents, error: fetchError } = await supabase
      .from('story_comments')
      .select('*')
      .eq('series_id', seriesId)
      .is('parent_id', null)
      .order('created_at', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (fetchError) {
      setError(fetchError.message);
      setLoading(false);
      setLoadingMore(false);
      return;
    }

    const parentRows = (parents || []) as CommentRow[];
    const parentIds = parentRows.map((item) => item.id);

    let replyRows: CommentRow[] = [];

    if (parentIds.length > 0) {
      const { data: replies, error: replyError } = await supabase
        .from('story_comments')
        .select('*')
        .in('parent_id', parentIds)
        .order('created_at', { ascending: true });

      if (replyError) {
        setError(replyError.message);
      } else {
        replyRows = (replies || []) as CommentRow[];
      }
    }

    const allRows = [...parentRows, ...replyRows];
    const allIds = allRows.map((item) => item.id);

    let likes: { comment_id: string; user_id: string }[] = [];

    if (allIds.length > 0) {
      const { data: likeRows } = await supabase
        .from('story_comment_likes')
        .select('comment_id, user_id')
        .in('comment_id', allIds);

      likes = likeRows || [];
    }

    const makeDisplay = (item: CommentRow): DisplayComment => {
      const itemLikes = likes.filter(
        (like) => like.comment_id === item.id
      );

      return {
        ...item,
        likesCount: itemLikes.length,
        likedByMe: !!userId && itemLikes.some(
          (like) => like.user_id === userId
        ),
        replies: [],
      };
    };

    const replyMap = new Map<string, DisplayComment[]>();

    replyRows.forEach((reply) => {
      if (!reply.parent_id) return;
      const list = replyMap.get(reply.parent_id) || [];
      list.push(makeDisplay(reply));
      replyMap.set(reply.parent_id, list);
    });

    const nextComments = parentRows.map((parent) => ({
      ...makeDisplay(parent),
      replies: replyMap.get(parent.id) || [],
    }));

    setComments((previous) =>
      reset ? nextComments : [...previous, ...nextComments]
    );

    setHasMore(parentRows.length === PAGE_SIZE);
    setLoading(false);
    setLoadingMore(false);
  }, [seriesId, comments.length, userId]);

  useEffect(() => {
    loadComments(true);
  }, [seriesId, userId]);

  const sendComment = async () => {
    if (!userId) {
      setError('Comment karne ke liye pehle login karo.');
      return;
    }

    const text = content.trim();
    if (!text || sending) return;

    setSending(true);
    setError('');

    const { error: insertError } = await supabase
      .from('story_comments')
      .insert({
        series_id: seriesId,
        user_id: userId,
        content: text,
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setContent('');
      await loadComments(true);
    }

    setSending(false);
  };

  const sendReply = async () => {
    if (!userId || !replyTo) {
      setError('Reply karne ke liye pehle login karo.');
      return;
    }

    const text = replyContent.trim();
    if (!text || sending) return;

    setSending(true);
    setError('');

    const { error: insertError } = await supabase
      .from('story_comments')
      .insert({
        series_id: seriesId,
        user_id: userId,
        parent_id: replyTo.id,
        content: text,
      });

    if (insertError) {
      setError(insertError.message);
    } else {
      setReplyContent('');
      setReplyTo(null);
      await loadComments(true);
    }

    setSending(false);
  };

  const toggleLike = async (comment: DisplayComment) => {
    if (!userId) {
      setError('Like karne ke liye pehle login karo.');
      return;
    }

    setError('');

    if (comment.likedByMe) {
      const { error: deleteError } = await supabase
        .from('story_comment_likes')
        .delete()
        .eq('comment_id', comment.id)
        .eq('user_id', userId);

      if (deleteError) {
        setError(deleteError.message);
        return;
      }
    } else {
      const { error: insertError } = await supabase
        .from('story_comment_likes')
        .insert({
          comment_id: comment.id,
          user_id: userId,
        });

      if (insertError) {
        setError(insertError.message);
        return;
      }
    }

    await loadComments(true);
  };

  const deleteComment = async (comment: CommentRow) => {
    if (!userId || comment.user_id !== userId) return;

    const confirmed = window.confirm('Apna comment delete karna hai?');
    if (!confirmed) return;

    const { error: deleteError } = await supabase
      .from('story_comments')
      .update({ is_deleted: true })
      .eq('id', comment.id)
      .eq('user_id', userId);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    await loadComments(true);
  };

  const renderComment = (comment: DisplayComment, isReply = false) => (
    <div
      key={comment.id}
      className={`py-3 ${isReply ? 'ml-7 border-l border-white/10 pl-3' : 'border-b border-white/10'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-orange-400">
            @{comment.author_username || 'Listener'}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-white/90">
            {comment.is_deleted
              ? 'This comment was deleted'
              : comment.content}
          </p>
          <p className="mt-1 text-xs text-white/40">
            {new Date(comment.created_at).toLocaleString()}
          </p>
        </div>

        {userId === comment.user_id && !comment.is_deleted && (
          <button
            onClick={() => deleteComment(comment)}
            className="shrink-0 rounded-lg p-2 text-white/40 hover:text-red-400"
            aria-label="Delete comment"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      {!comment.is_deleted && (
        <div className="mt-2 flex items-center gap-4">
          <button
            onClick={() => toggleLike(comment)}
            className={`flex items-center gap-1 text-xs ${
              comment.likedByMe ? 'text-orange-400' : 'text-white/50'
            }`}
          >
            <Heart
              size={15}
              fill={comment.likedByMe ? 'currentColor' : 'none'}
            />
            {comment.likesCount}
          </button>

          {!isReply && (
            <button
              onClick={() => {
                setReplyTo(comment);
                setReplyContent('');
              }}
              className="flex items-center gap-1 text-xs text-white/50"
            >
              <MessageCircle size={15} />
              Reply
            </button>
          )}
        </div>
      )}

      {comment.replies.map((reply) => renderComment(reply, true))}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70"
      onClick={onClose}
    >
      <section
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl border border-white/10 bg-[#16131c] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Comments</h2>
            <p className="text-xs text-white/40">Story discussion</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full bg-white/10 p-2 text-white"
            aria-label="Close comments"
          >
            <X size={20} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          {error && (
            <p className="my-3 break-words rounded-lg bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </p>
          )}

          {loading ? (
            <p className="py-10 text-center text-sm text-white/50">
              Loading comments...
            </p>
          ) : comments.length === 0 ? (
            <p className="py-10 text-center text-sm text-white/50">
              Abhi koi comment nahi hai. Pehla comment karo!
            </p>
          ) : (
            comments.map((comment) => renderComment(comment))
          )}

          {!loading && hasMore && (
            <button
              onClick={() => loadComments(false)}
              disabled={loadingMore}
              className="my-4 w-full rounded-xl bg-white/5 py-3 text-sm text-orange-400 disabled:opacity-50"
            >
              {loadingMore ? 'Loading...' : 'Load more comments'}
            </button>
          )}
        </div>

        <div className="border-t border-white/10 p-4">
          {replyTo && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
              <p className="text-xs text-orange-400">
                Replying to @{replyTo.author_username || 'Listener'}
              </p>
              <button
                onClick={() => setReplyTo(null)}
                className="text-white/50"
              >
                <X size={15} />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <textarea
              value={replyTo ? replyContent : content}
              onChange={(event) =>
                replyTo
                  ? setReplyContent(event.target.value)
                  : setContent(event.target.value)
              }
              placeholder={userId ? 'Write a comment...' : 'Login to comment...'}
              maxLength={2000}
              rows={2}
              className="max-h-24 min-h-12 flex-1 resize-none rounded-2xl border border-white/10 bg-[#24202d] px-4 py-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-orange-500"
            />
            <button
              onClick={replyTo ? sendReply : sendComment}
              disabled={sending || !(replyTo ? replyContent.trim() : content.trim())}
              className="rounded-full bg-orange-500 p-3 text-white disabled:opacity-40"
              aria-label="Send comment"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
      }
      
