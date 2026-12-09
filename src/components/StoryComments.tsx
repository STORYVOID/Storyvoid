
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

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

function formatRelativeTime(dateString: string) {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(dateString).getTime()) / 1000)
  );

  if (seconds < 5) return 'Just now';
  if (seconds < 60) return `${seconds} sec ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;

  const years = Math.floor(days / 365);
  return `${years} year${years === 1 ? '' : 's'} ago`;
}

export default function StoryComments({ seriesId, onClose }: StoryCommentsProps) {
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
  const [, setTimeRefresh] = useState(0);

  // Refresh relative timestamps automatically.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setTimeRefresh(value => value + 1);
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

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
    const parentIds = parentRows.map(item => item.id);
    let replyRows: CommentRow[] = [];

    if (parentIds.length) {
      const { data: replies, error: replyError } = await supabase
        .from('story_comments')
        .select('*')
        .in('parent_id', parentIds)
        .order('created_at', { ascending: true });

      if (replyError) setError(replyError.message);
      else replyRows = (replies || []) as CommentRow[];
    }

    const allIds = [...parentRows, ...replyRows].map(item => item.id);
    let likes: { comment_id: string; user_id: string }[] = [];

    if (allIds.length) {
      const { data: likeRows, error: likeError } = await supabase
        .from('story_comment_likes')
        .select('comment_id, user_id')
        .in('comment_id', allIds);

      if (likeError) setError(likeError.message);
      likes = likeRows || [];
    }

    const makeDisplay = (item: CommentRow): DisplayComment => {
      const itemLikes = likes.filter(like => like.comment_id === item.id);

      return {
        ...item,
        likesCount: itemLikes.length,
        likedByMe: !!userId && itemLikes.some(like => like.user_id === userId),
        replies: [],
      };
    };

    const replyMap = new Map<string, DisplayComment[]>();

    replyRows.forEach(reply => {
      if (!reply.parent_id) return;

      const list = replyMap.get(reply.parent_id) || [];
      list.push(makeDisplay(reply));
      replyMap.set(reply.parent_id, list);
    });

    const nextComments = parentRows.map(parent => ({
      ...makeDisplay(parent),
      replies: replyMap.get(parent.id) || [],
    }));

    setComments(previous => reset ? nextComments : [...previous, ...nextComments]);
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
      .insert({ series_id: seriesId, user_id: userId, content: text });

    if (insertError) setError(insertError.message);
    else {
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

    if (insertError) setError(insertError.message);
    else {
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
        .insert({ comment_id: comment.id, user_id: userId });

      if (insertError) {
        setError(insertError.message);
        return;
      }
    }

    await loadComments(true);
  };

  const deleteComment = async (comment: CommentRow) => {
    if (!userId || comment.user_id !== userId) return;
    if (!window.confirm('Apna comment delete karna hai?')) return;

    const { error: deleteError } = await supabase
      .from('story_comments')
      .update({ is_deleted: true })
      .eq('id', comment.id)
      .eq('user_id', userId);

    if (deleteError) setError(deleteError.message);
    else await loadComments(true);
  };

  const renderComment = (comment: DisplayComment, isReply = false) => (
    <div
      key={comment.id}
      className={`py-2 ${isReply ? 'ml-5 border-l border-white/10 pl-3' : 'border-b border-white/10'}`}
    >
      <p className="text-sm font-semibold text-orange-400">
        @{comment.author_username || 'Listener'}
      </p>

      <p className={`mt-1 whitespace-pre-wrap break-words text-sm ${
        comment.is_deleted ? 'italic text-white/40' : 'text-white/90'
      }`}>
        {comment.is_deleted ? 'This comment was deleted' : comment.content}
      </p>

      <div className="mt-2 flex min-h-6 items-center gap-3">
        {!comment.is_deleted && (
          <>
            <button
              onClick={() => toggleLike(comment)}
              className={`flex items-center gap-1 text-xs ${
                comment.likedByMe ? 'text-orange-400' : 'text-white/50'
              }`}
            >
              {comment.likedByMe ? '❤️' : '♡'} {comment.likesCount}
            </button>

            {!isReply && (
              <button
                onClick={() => {
                  setReplyTo(comment);
                  setReplyContent('');
                }}
                className="text-xs text-white/50"
              >
                ↩ Reply
              </button>
            )}
          </>
        )}

        <span
          className="text-xs text-white/40"
          title={new Date(comment.created_at).toLocaleString()}
        >
          {formatRelativeTime(comment.created_at)}
        </span>

        <div className="flex-1" />

        {userId === comment.user_id && !comment.is_deleted && (
          <button
            onClick={() => deleteComment(comment)}
            className="rounded-md p-1 text-sm text-white/40 hover:text-red-400"
            aria-label="Delete comment"
            title="Delete comment"
          >
            🗑
          </button>
        )}
      </div>

      {comment.replies.map(reply => renderComment(reply, true))}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70"
      onClick={onClose}
    >
      <section
        className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl border border-white/10 bg-[#16131c] shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <div>
            <h2 className="text-lg font-bold text-white">Comments</h2>
            <p className="text-xs text-white/40">Story discussion</p>
          </div>

          <button
            onClick={onClose}
            className="rounded-full bg-white/10 px-3 py-2 text-white"
            aria-label="Close comments"
          >
            ✕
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
            comments.map(comment => renderComment(comment))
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

        <div className="border-t border-white/10 p-3">
          {replyTo && (
            <div className="mb-2 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2">
              <p className="text-xs text-orange-400">
                Replying to @{replyTo.author_username || 'Listener'}
              </p>
              <button
                onClick={() => setReplyTo(null)}
                className="text-white/50"
              >
                ✕
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <textarea
              value={replyTo ? replyContent : content}
              onChange={event =>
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
              className="rounded-full bg-orange-500 px-4 py-3 text-white disabled:opacity-40"
              aria-label="Send comment"
            >
              ➤
            </button>
          </div>
        </div>
      </section>
    </div>
  );
  }
      
