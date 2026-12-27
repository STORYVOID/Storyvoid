
import { useState, useEffect, useMemo } from 'react';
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

  const recentlyAdded = useMemo(() => {
    return [...allStories]
      .sort((a: any, b: any) =>
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
      )
      .slice(0, 6);
  }, [allStories]);

  // Until real listening analytics are available, use episode depth as a
  // transparent discovery proxy rather than inventing play-count data.
  const popularStories = useMemo(() => {
    return [...allStories]
      .sort((a: any, b: any) =>
        (Number(b.episodesCount) || 0) - (Number(a.episodesCount) || 0)
      )
      .slice(0, 6);
  }, [allStories]);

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
              className="relative w-full overflow-hidden rounded-2xl border border-orange-400/50 shadow-[0_12px_35px_rgba(255,116,28,0.16)]"
              style={{ aspectRatio: '1.9 / 1' }}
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

              <div className="absolute bottom-0 left-0 right-0 p-4">
                <span className="inline-block rounded-md bg-[#ff741c] px-2 py-0.5 text-[9px] font-black tracking-wide">
                  🔥 TRENDING & FEATURED
                </span>

                <h2 className="text-lg font-black mt-1.5 text-white leading-tight">
                  {displayedBannerTitle}
                </h2>

                <p className="text-xs text-gray-200 mt-1.5 line-clamp-2 max-w-[92%]">
                  {displayedBannerDescription}
                </p>

                <button
                  onClick={handleFeaturedPlay}
                  className="mt-3 rounded-xl bg-[#ff741c] px-4 py-2 text-xs font-extrabold shadow-lg shadow-orange-950/30 cursor-pointer hover:bg-orange-500 transition-colors"
                >
                  ✨ Play Now
                </button>
              </div>
            </div>
          )}

          {/* RECENTLY ADDED */}
          {!loadingStories && recentlyAdded.length > 0 && (
            <section className="space-y-2 pt-1">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[9px] font-black tracking-[0.2em] text-[#ff984e] uppercase">Fresh arrivals</p>
                  <h2 className="text-sm font-extrabold text-white">Recently Added</h2>
                </div>
                <span className="text-[10px] text-gray-500">NEW SERIES</span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
                {recentlyAdded.map((story: any) => (
                  <button
                    key={story.series_id || story.title}
                    onClick={() => onSelectStory(story.title)}
                    className="w-28 shrink-0 text-left group cursor-pointer"
                  >
                    <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#211c28]">
                      {story.cover_url ? (
                        <img src={story.cover_url} alt={story.title} className="h-36 w-28 object-cover transition-transform duration-300 group-hover:scale-105" />
                      ) : (
                        <div className="h-36 w-28 flex items-center justify-center text-2xl">🎧</div>
                      )}
                      <span className="absolute left-1.5 top-1.5 rounded-md bg-[#ff741c] px-1.5 py-0.5 text-[8px] font-black text-white">NEW</span>
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-bold text-white">{story.title}</p>
                    <p className="text-[9px] text-gray-400">{story.episodesCount} episodes</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* POPULAR STORIES */}
          {!loadingStories && popularStories.length > 0 && (
            <section className="space-y-2 pt-1">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[9px] font-black tracking-[0.2em] text-[#ff984e] uppercase">Worth exploring</p>
                  <h2 className="text-sm font-extrabold text-white">Popular Stories</h2>
                </div>
                <span className="text-[10px] text-gray-500">TOP SERIES</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {popularStories.slice(0, 4).map((story: any, index: number) => (
                  <button
                    key={story.series_id || story.title}
                    onClick={() => onSelectStory(story.title)}
                    className="flex min-w-0 items-center gap-2 rounded-xl border border-[#302b39] bg-gradient-to-r from-[#211b27] to-[#17141d] p-2 text-left hover:border-orange-500/60 transition-colors"
                  >
                    <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-[#302838]">
                      {story.cover_url ? (
                        <img src={story.cover_url} alt={story.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center">🎧</div>
                      )}
                      <span className="absolute bottom-0 left-0 rounded-tr-md bg-[#ff741c] px-1 text-[8px] font-black">{index + 1}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-[10px] font-bold text-white">{story.title}</p>
                      <p className="mt-1 text-[9px] text-gray-400">{story.episodesCount} episodes</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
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
