
import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';
import StoryComments from './StoryComments';

interface EpisodeListProps {
  episodes: any[];
  onEpisodeClick: (episode: any, playlist: any[]) => void;
  unlockedEpisodes: Record<string, boolean>;
  selectedStory?: any;
  onBackToStories?: () => void;
  currentPlayingEpisode?: any;
  isPlaying?: boolean;
  userEmail?: string;
  storyViewCount?: number;
}

export const EpisodeList: React.FC<EpisodeListProps> = ({
  episodes,
  onEpisodeClick,
  unlockedEpisodes,
  selectedStory,
  onBackToStories,
  currentPlayingEpisode,
  isPlaying,
  storyViewCount = 0,
}) => {
  const [isFollowed, setIsFollowed] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);
  const [followMessage, setFollowMessage] = useState('');
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(0);

  const seriesId = selectedStory?.series_id || null;

  const loadCommentCount = useCallback(async () => {
    if (!seriesId) {
      setCommentCount(0);
      return;
    }

    const { count, error } = await supabase
      .from('story_comments')
      .select('id', { count: 'exact', head: true })
      .eq('series_id', seriesId);

    if (error) {
      console.error('Comment count error:', error);
      return;
    }

    setCommentCount(count || 0);
  }, [seriesId]);

  const loadFollowData = async () => {
    if (!seriesId) {
      setFollowerCount(0);
      setIsFollowed(false);
      return;
    }

    try {
      setFollowLoading(true);

      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      const userId = userData.user?.id;

      const countRequest = supabase
        .from('story_follows')
        .select('series_id', { count: 'exact', head: true })
        .eq('series_id', seriesId);

      const statusRequest = userId
        ? supabase
            .from('story_follows')
            .select('series_id')
            .eq('series_id', seriesId)
            .eq('user_id', userId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null });

      const [countResult, statusResult] = await Promise.all([
        countRequest,
        statusRequest,
      ]);

      if (countResult.error) throw countResult.error;
      if (statusResult.error) throw statusResult.error;

      setFollowerCount(countResult.count || 0);
      setIsFollowed(!!statusResult.data);
      setFollowMessage('');
    } catch (error) {
      console.error('Follow data loading error:', error);
      setFollowMessage('Could not load follow details.');
    } finally {
      setFollowLoading(false);
    }
  };

  useEffect(() => {
    loadFollowData();
    loadCommentCount();
  }, [seriesId, loadCommentCount]);

  // Automatically update comment count when comments change.
  useEffect(() => {
    if (!seriesId) return;

    const channel = supabase
      .channel(`comments-count-${seriesId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'story_comments',
          filter: `series_id=eq.${seriesId}`,
        },
        () => {
          loadCommentCount();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [seriesId, loadCommentCount]);

  const toggleFollow = async () => {
    if (!seriesId || followLoading) return;

    try {
      setFollowLoading(true);
      setFollowMessage('');

      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      const userId = userData.user?.id;

      if (!userId) {
        setFollowMessage('Please login to follow this story.');
        return;
      }

      if (isFollowed) {
        const { error } = await supabase
          .from('story_follows')
          .delete()
          .eq('series_id', seriesId)
          .eq('user_id', userId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('story_follows')
          .insert({
            series_id: seriesId,
            user_id: userId,
          });

        if (error) throw error;
      }

      await loadFollowData();
    } catch (error: any) {
      console.error('Follow update error:', error);
      setFollowMessage(
        error.message || 'Could not update follow. Please try again.'
      );
    } finally {
      setFollowLoading(false);
    }
  };

  return (
    <div className="space-y-3 w-full pb-24">
      <div className="flex justify-between items-center mb-1 gap-2">
        {onBackToStories && (
          <button
            onClick={onBackToStories}
            className="inline-flex items-center text-[11px] text-[#ff8a43] font-bold px-3 py-2 rounded-xl bg-[#1a151f] border border-orange-500/60 shadow-sm shadow-orange-950/30 hover:border-orange-400 hover:bg-[#211923] transition-colors cursor-pointer"
          >
            ← Back
          </button>
        )}

        <div className="flex flex-col items-end">
          <button
            onClick={toggleFollow}
            disabled={!seriesId || followLoading}
            className={`text-[11px] font-bold px-3.5 py-1.5 rounded-xl border transition-all ${
              isFollowed
                ? 'bg-[#ff741c] text-white border-[#ff741c]'
                : 'bg-[#16131c] text-[#ff8a43] border-gray-800'
            } ${
              !seriesId || followLoading
                ? 'opacity-60 cursor-not-allowed'
                : 'cursor-pointer'
            }`}
          >
            {followLoading
              ? 'Loading...'
              : isFollowed
                ? '❤️ Following'
                : '🤍 Follow Series'}
          </button>

          <span className="text-[10px] text-gray-400 mt-1">
            {followerCount} {followerCount === 1 ? 'Follower' : 'Followers'}
          </span>
        </div>
      </div>

      {followMessage && (
        <p className="text-[10px] text-orange-400 text-right">
          {followMessage}
        </p>
      )}

      {selectedStory && (
        <div className="bg-[#16131c] p-3 rounded-2xl border border-gray-800 flex gap-3 items-center shadow-lg">
          <img
            src={selectedStory.poster_url || selectedStory.cover_url || ''}
            alt="Poster"
            className="w-20 h-24 object-cover rounded-xl border border-gray-700 shrink-0"
          />
          <div className="flex-1 space-y-1 overflow-hidden">
            <span className="text-[9px] bg-orange-950 text-orange-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider inline-block">
              {selectedStory.genre || 'Drama'}
            </span>
            <h2 className="text-xs font-black text-white truncate">
              {selectedStory.title}
            </h2>
            <p className="text-[10px] text-gray-300 line-clamp-2">
              {selectedStory.description || 'An immersive audio series.'}
            </p>
            <p className="text-[10px] text-gray-400">◉ {storyViewCount.toLocaleString()} listens</p>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center mt-4 mb-2">
        <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wide">
          Episodes Playlist
        </h3>
        <span className="text-[10px] text-gray-500">
          {episodes.length} Episodes
        </span>
      </div>

      <div className="space-y-2 w-full">
        {episodes.map((ep, idx) => {
          const price = Number(ep.coin_price || 0);
          const isUnlocked = price === 0 || unlockedEpisodes[ep.id];
          const isCurrentPlaying = currentPlayingEpisode?.id === ep.id;

          return (
            <div
              key={ep.id || idx}
              className={`p-3 rounded-xl border transition-all flex justify-between items-center w-full shadow-md ${
                isCurrentPlaying
                  ? 'border-[#ff741c] bg-[#1a151f]'
                  : 'border-gray-800 bg-[#16131c]'
              }`}
            >
              <div className="space-y-0.5 pr-2 flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="text-[9px] bg-gray-800 text-gray-300 px-1.5 py-0.5 rounded font-bold shrink-0">
                    EP {idx + 1}
                  </span>
                  <h4 className="text-xs font-bold text-white truncate">
                    {ep.episode_title || `Episode ${idx + 1}`}
                  </h4>
                </div>

                <p className="text-[10px] font-medium">
                  {price > 0 && !isUnlocked ? (
                    <span className="text-yellow-400">
                      🔒 {price} Coins
                    </span>
                  ) : isCurrentPlaying ? (
                    <span className="text-[#ff741c] font-bold">
                      {isPlaying ? '▶ Playing...' : '⏸ Paused'}
                    </span>
                  ) : (
                    <span className="text-emerald-400">✨ Ready</span>
                  )}
                </p>
              </div>

              <button
                onClick={() => onEpisodeClick(ep, episodes)}
                className="text-[11px] font-bold px-3.5 py-1.5 rounded-xl bg-[#ff741c] hover:bg-orange-600 text-white transition-all cursor-pointer shrink-0 flex items-center gap-1"
              >
                {price > 0 && !isUnlocked
                  ? 'Unlock'
                  : isCurrentPlaying && isPlaying
                    ? '⏸ Pause'
                    : '▶ Play'}
              </button>
            </div>
          );
        })}
      </div>

      {seriesId && (
        <>
          <button
            onClick={() => setCommentsOpen(true)}
            className="fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full bg-[#ff741c] px-4 py-3 text-sm font-bold text-white shadow-xl"
          >
            <span className="text-lg">💬</span>
            Comments

            {/* Small comment count badge */}
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#0e0c12] bg-white px-1 text-[10px] font-extrabold text-[#ff741c]">
              {commentCount > 99 ? '99+' : commentCount}
            </span>
          </button>

          {commentsOpen && (
            <StoryComments
              seriesId={seriesId}
              onClose={() => setCommentsOpen(false)}
            />
          )}
        </>
      )}
    </div>
  );
};
              
