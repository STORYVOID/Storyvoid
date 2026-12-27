
import { useState, useEffect } from 'react';
import { EpisodeList } from './EpisodeList';
import { useFeaturedBanner } from '../hooks/useFeaturedBanner';

interface HomeTabProps {
  genres: string[];
  selectedGenreFilter: string;
  onGenreChange: (genre: string) => void;
  selectedStory: any;
  onBackToStories: () => void;
  onEpisodeClick: (episode: any, playlist: any[]) => void;
  unlockedEpisodes: Record<string, boolean>;
  bannerImage: string;
  bannerTitle: string;
  bannerDescription: string;
  onPlayFeatured: () => void;
  filteredStories: any[];
  allStories?: any[];
  loadingStories: boolean;
  onRefresh: () => void;
  onSelectStory: (title: string) => void;
  currentPlayingEpisode?: any;
  isPlaying?: boolean;
  userEmail?: string;
  onWatchAd?: () => void;
  adsWatched?: number;
  adMessage?: string;
  isClaimingReward?: boolean;
  coinBalance?: number;
  onOpenProfile?: () => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  genres,
  selectedGenreFilter,
  onGenreChange,
  selectedStory,
  onBackToStories,
  onEpisodeClick,
  unlockedEpisodes,
  bannerImage,
  bannerTitle,
  bannerDescription,
  onPlayFeatured,
  filteredStories,
  allStories = filteredStories,
  loadingStories,
  onRefresh,
  onSelectStory,
  currentPlayingEpisode,
  isPlaying,
  userEmail = 'guest',
  onWatchAd,
  adsWatched = 0,
  adMessage = '',
  isClaimingReward = false,
}) => {
  const {
    storyTitle: sharedFeaturedTitle,
    imageUrl: sharedFeaturedImage,
    isEnabled: isFeaturedEnabled,
  } = useFeaturedBanner();

  const [promoTitle, setPromoTitle] = useState('');
  const [promoMediaUrl, setPromoMediaUrl] = useState('');
  const [promoLink, setPromoLink] = useState('');
  const [isPromoEnabled, setIsPromoEnabled] = useState(true);
  const [recentEpisode, setRecentEpisode] = useState<any>(null);

  useEffect(() => {
    try {
      setPromoTitle(localStorage.getItem('storyvoid_promo_title') || '');
      setPromoMediaUrl(localStorage.getItem('storyvoid_promo_media') || '');
      setPromoLink(localStorage.getItem('storyvoid_promo_link') || '');

      setIsPromoEnabled(
        localStorage.getItem('storyvoid_promo_enabled') !== 'false'
      );
    } catch (err) {
      console.error('Error loading promo config:', err);
    }
  }, []);

  useEffect(() => {
    try {
      const historyKey = `storyvoid_history_${(userEmail || 'guest').toLowerCase()}`;
      const savedHistory = localStorage.getItem(historyKey);
      const history = savedHistory ? JSON.parse(savedHistory) : [];
      setRecentEpisode(Array.isArray(history) ? history[0] || null : null);
    } catch (err) {
      console.error('Listening history load error:', err);
      setRecentEpisode(null);
    }
  }, [userEmail, currentPlayingEpisode]);

  const isVideoFile = (url: string) => {
    if (!url) return false;
    const lower = url.toLowerCase();

    return (
      lower.endsWith('.mp4') ||
      lower.endsWith('.webm') ||
      lower.endsWith('.ogg') ||
      lower.includes('video')
    );
  };

  const dailyLimitReached = adsWatched >= 5;

  const featuredStory = sharedFeaturedTitle
    ? allStories.find(
        (story: any) => story.title === sharedFeaturedTitle
      )
    : null;

  const displayedBannerTitle =
    sharedFeaturedTitle || bannerTitle;

  const displayedBannerImage =
    sharedFeaturedImage || bannerImage;

  const displayedBannerDescription =
    featuredStory?.description || bannerDescription;

  const handleFeaturedPlay = () => {
    if (sharedFeaturedTitle) {
      onSelectStory(sharedFeaturedTitle);
    } else {
      onPlayFeatured();
    }
  };

  return (
    <div className="space-y-4 pb-20 relative">
      {/* GENRES */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {genres.map((genre) => (
          <button
            key={genre}
            onClick={() => onGenreChange(genre)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold border cursor-pointer transition-all ${
              selectedGenreFilter === genre
                ? 'bg-[#ff741c] text-white border-[#ff741c]'
                : 'bg-[#17141d] text-gray-400 border-[#302b39]'
            }`}
          >
            {genre}
          </button>
        ))}
      </div>

      {/* SELECTED STORY VIEW */}
      {selectedStory ? (
        <EpisodeList
          episodes={selectedStory.episodes}
          onEpisodeClick={(ep: any, playlist: any[]) =>
            onEpisodeClick(ep, playlist)
          }
          unlockedEpisodes={unlockedEpisodes}
          selectedStory={selectedStory}
          onBackToStories={onBackToStories}
          currentPlayingEpisode={currentPlayingEpisode}
          isPlaying={isPlaying}
          userEmail={userEmail}
        />
      ) : (
        <>
          {/* PROMOTIONAL BANNER */}
          {isPromoEnabled && promoMediaUrl && (
            <div
              className="relative w-full overflow-hidden rounded-2xl border border-orange-500/40 shadow-lg"
              style={{ aspectRatio: '2.05 / 1' }}
            >
              {isVideoFile(promoMediaUrl) ? (
                <video
                  src={promoMediaUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <img
                  src={promoMediaUrl}
                  alt={promoTitle || 'Promo'}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

              <div className="absolute bottom-0 left-0 right-0 p-3 flex justify-between items-end">
                <div>
                  <span className="inline-block rounded-md bg-purple-600 px-2 py-0.5 text-[9px] font-black tracking-wide text-white">
                    📢 SPECIAL PROMO
                  </span>

                  <h3 className="text-xs font-black mt-1 text-white">
                    {promoTitle || 'Special Announcement'}
                  </h3>
                </div>

                {promoLink && (
                  <a
                    href={promoLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl bg-[#ff741c] px-3 py-1 text-[11px] font-bold text-white shadow hover:bg-orange-600 transition-all cursor-pointer"
                  >
                    Check Out →
                  </a>
                )}
              </div>
            </div>
          )}

          {/* SHARED FEATURED BANNER */}
          {isFeaturedEnabled && (
            <div
              className="relative w-full overflow-hidden rounded-2xl border border-[#69422e]"
              style={{ aspectRatio: '2.05 / 1' }}
            >
              {displayedBannerImage && (
                isVideoFile(displayedBannerImage) ? (
                  <video
                    src={displayedBannerImage}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={displayedBannerImage}
                    alt={displayedBannerTitle}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-transparent" />

              <div className="absolute bottom-0 left-0 right-0 p-3">
                <span className="inline-block rounded-md bg-[#ff741c] px-2 py-0.5 text-[9px] font-black tracking-wide">
                  🔥 TRENDING & FEATURED
                </span>

                <h2 className="text-sm font-black mt-1.5 text-white">
                  {displayedBannerTitle}
                </h2>

                <p className="text-[11px] text-gray-200 mt-1 line-clamp-1">
                  {displayedBannerDescription}
                </p>

                <button
                  onClick={handleFeaturedPlay}
                  className="mt-2 rounded-xl bg-[#ff741c] px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                >
                  ✨ Play Now
                </button>
              </div>
            </div>
          )}

          {/* EARN FREE COINS CARD */}
          <div className="rounded-2xl border border-[#302b39] bg-[#17141d] p-3 space-y-2 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-[#ffd329] text-xs flex items-center gap-1">
                  🟡 EARN FREE COINS ({adsWatched}/5 Ads Watched)
                </h3>

                <p className="text-[10px] text-gray-300 mt-0.5">
                  Watch rewarded ad to get instant +6 coins! (Max 30/day)
                </p>
              </div>

              <button
                onClick={onWatchAd}
                disabled={dailyLimitReached || isClaimingReward || !onWatchAd}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-black transition-all ${
                  dailyLimitReached || isClaimingReward || !onWatchAd
                    ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                    : 'bg-[#f4bd00] text-black cursor-pointer hover:bg-yellow-400'
                }`}
              >
                {isClaimingReward
                  ? 'Loading Ad...'
                  : dailyLimitReached
                    ? 'Limit Reached'
                    : 'Watch Ad'}
              </button>
            </div>

            {adMessage && (
              <p className="text-[10px] text-orange-400 font-semibold bg-[#121017] p-1.5 rounded-lg text-center">
                {adMessage}
              </p>
            )}

            {dailyLimitReached && (
              <p className="text-[10px] text-gray-400 text-center">
                Daily limit completed. Come back tomorrow!
              </p>
            )}
          </div>

          {/* CONTINUE LISTENING */}
          {recentEpisode?.title && (
            <section className="rounded-2xl border border-orange-500/25 bg-gradient-to-r from-[#24170f] to-[#17141d] p-3 shadow-md">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-wider text-[#ff984e]">
                    Continue Listening
                  </p>
                  <h3 className="mt-1 truncate text-sm font-bold text-white">
                    {recentEpisode.title}
                  </h3>
                  <p className="mt-0.5 truncate text-[10px] text-gray-400">
                    {recentEpisode.episode_title || 'Your recently played episode'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectStory(recentEpisode.title)}
                  className="shrink-0 rounded-xl bg-[#ff741c] px-3.5 py-2 text-[11px] font-bold text-white transition-colors hover:bg-orange-600"
                >
                  Continue →
                </button>
              </div>
            </section>
          )}

          {/* STORY COLLECTION */}
          <div className="flex items-center justify-between mt-2">
            <h2 className="text-xs font-bold text-gray-300 uppercase tracking-wide">
              ALL AUDIO SERIES
            </h2>

            <button
              onClick={onRefresh}
              className="text-[#ff984e] text-[10px] font-bold underline cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {loadingStories ? (
            <p className="text-gray-400 text-xs py-4 text-center">
              Loading stories...
            </p>
          ) : filteredStories.length === 0 ? (
            <p className="text-gray-400 text-xs py-4 text-center">
              No stories available.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredStories.map((story: any) => (
                <button
                  key={story.title}
                  onClick={() => onSelectStory(story.title)}
                  className="min-w-0 rounded-xl border border-[#302b39] bg-[#17141d] p-2.5 text-left overflow-hidden cursor-pointer hover:border-orange-500 transition-all shadow-md"
                >
                  {story.cover_url ? (
                    <img
                      src={story.cover_url}
                      alt={story.title}
                      className="w-full h-32 rounded-lg object-cover border border-[#393343]"
                    />
                  ) : (
                    <div className="w-full h-32 rounded-lg bg-[#25202c] flex items-center justify-center">
                      <span className="text-2xl">🎧</span>
                    </div>
                  )}

                  <span className="inline-block mt-2 rounded-md bg-[#542b20] text-[#ffbb83] px-2 py-0.5 text-[9px] font-bold">
                    {story.genre || 'Drama'}
                  </span>

                  <h3 className="font-bold text-xs mt-1 truncate text-white">
                    {story.title}
                  </h3>

                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {story.episodesCount}{' '}
                    {story.episodesCount === 1 ? 'Episode' : 'Episodes'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
