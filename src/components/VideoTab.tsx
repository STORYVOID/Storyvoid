import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';

interface VideoSeries {
  id: string;
  title: string;
  genre: string | null;
  description: string | null;
  poster_url: string | null;
  created_at?: string;
}

interface VideoEpisode {
  id: string;
  series_id: string;
  episode_number: number;
  title: string;
  description: string | null;
  video_url: string | null;
  storage_path: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
}

interface WatchHistory {
  episode: VideoEpisode;
  series: VideoSeries;
  currentTime: number;
  updatedAt: number;
}

export const VideoTab: React.FC<{ userEmail?: string; initialSeriesId?: string | null; onBackToSearch?: () => void }> = ({ userEmail = 'guest', initialSeriesId = null, onBackToSearch }) => {
  const [seriesList, setSeriesList] = useState<VideoSeries[]>([]);
  const [episodes, setEpisodes] = useState<VideoEpisode[]>([]);
  const [selectedSeries, setSelectedSeries] =
    useState<VideoSeries | null>(null);
  const [currentEpisode, setCurrentEpisode] =
    useState<VideoEpisode | null>(null);

  const [history, setHistory] = useState<WatchHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [error, setError] = useState('');
  const [isVideoEnabled, setIsVideoEnabled] = useState<boolean | null>(null);
  const [featuredSeriesId, setFeaturedSeriesId] = useState('');
  const [featuredEnabled, setFeaturedEnabled] = useState(true);
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMediaUrl, setPromoMediaUrl] = useState('');
  const [promoLink, setPromoLink] = useState('');
  const [promoEnabled, setPromoEnabled] = useState(false);

  const [videoUrl, setVideoUrl] = useState('');
  const [savedTime, setSavedTime] = useState(0);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({});
  const countedPlaybackRef = useRef(false);
  const [followedVideoSeriesIds, setFollowedVideoSeriesIds] = useState<string[]>([]);

  const followsKey = `storyvoid_video_follows_${userEmail.trim().toLowerCase() || 'guest'}`;

  const lastSaveRef = useRef<Record<string, number>>({});

  const historyKey = `storyvoid_video_history_${userEmail.toLowerCase()}`;

  useEffect(() => {
    loadVideoSystem();
    loadHistory();
    try {
      const savedFollows = localStorage.getItem(followsKey);
      const parsedFollows = savedFollows ? JSON.parse(savedFollows) : [];
      setFollowedVideoSeriesIds(Array.isArray(parsedFollows) ? parsedFollows : []);
    } catch (err) {
      console.error('Video follows loading error:', err);
      setFollowedVideoSeriesIds([]);
    }
  }, [userEmail]);

  const loadVideoSystem = async () => {
    setLoading(true);
    setError('');

    try {
      const { data: settings, error: settingsError } = await supabase
        .from('video_settings')
        .select('is_enabled, featured_series_id, featured_enabled, promo_title, promo_media_url, promo_link, promo_enabled')
        .eq('id', 1)
        .single();

      if (settingsError) throw settingsError;

      setIsVideoEnabled(settings.is_enabled);
      setFeaturedSeriesId(settings.featured_series_id || '');
      setFeaturedEnabled(settings.featured_enabled !== false);
      setPromoTitle(settings.promo_title || '');
      setPromoMediaUrl(settings.promo_media_url || '');
      setPromoLink(settings.promo_link || '');
      setPromoEnabled(settings.promo_enabled === true);

      if (!settings.is_enabled) {
        setSeriesList([]);
        return;
      }

      const { data, error: seriesError } = await supabase
        .from('video_series')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false });

      if (seriesError) throw seriesError;

      const publishedSeries = data || [];
      setSeriesList(publishedSeries);

      const { data: viewRows, error: viewsError } = await supabase.rpc('get_video_series_view_counts');
      if (viewsError) throw viewsError;
      const counts = Object.fromEntries((viewRows || []).map((row: { series_id: string; view_count: number | string }) => [row.series_id, Number(row.view_count) || 0]));
      setViewCounts(counts);
    } catch (err) {
      console.error('Video loading error:', err);
      setError('Videos load nahi ho paaye. Dobara try karein.');
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = () => {
    try {
      const saved = localStorage.getItem(historyKey);

      if (saved) {
        const parsed = JSON.parse(saved);
        const limited = Array.isArray(parsed) ? parsed.slice(0, 10) : [];
        if (Array.isArray(parsed) && parsed.length > 10) {
          localStorage.setItem(historyKey, JSON.stringify(limited));
        }
        setHistory(limited);
      } else {
        setHistory([]);
      }
    } catch (err) {
      console.error('Video history error:', err);
    }
  };

  const toggleVideoFollow = (series: VideoSeries) => {
    setFollowedVideoSeriesIds(previous => {
      const updated = previous.includes(series.id)
        ? previous.filter(id => id !== series.id)
        : [...previous, series.id];
      try {
        localStorage.setItem(followsKey, JSON.stringify(updated));
      } catch (err) {
        console.error('Could not save video follows:', err);
      }
      return updated;
    });
  };

  const clearHistory = () => {
    try {
      localStorage.removeItem(historyKey);
      setHistory([]);
      lastSaveRef.current = {};
    } catch (err) {
      console.error('Could not clear video history:', err);
    }
  };

  const saveHistory = (
    episode: VideoEpisode,
    series: VideoSeries,
    currentTime: number,
    force = false
  ) => {
    if (!Number.isFinite(currentTime) || currentTime <= 0) return;
    const now = Date.now();
    const lastSaved = lastSaveRef.current[episode.id] || 0;

    if (!force && now - lastSaved < 10000) return;

    lastSaveRef.current[episode.id] = now;

    const item: WatchHistory = {
      episode,
      series,
      currentTime,
      updatedAt: now,
    };

    setHistory(previous => {
      const updated = [
        item,
        ...previous.filter(
          entry => entry.episode.id !== episode.id
        ),
      ].slice(0, 10);

      try {
        localStorage.setItem(historyKey, JSON.stringify(updated));
      } catch (err) {
        console.error('Could not save video history:', err);
      }

      return updated;
    });
  };

  const getVideoUrl = (episode: VideoEpisode) => {
    if (episode.video_url) return episode.video_url;

    if (episode.storage_path) {
      const { data } = supabase.storage
        .from('storyvoid-videos')
        .getPublicUrl(episode.storage_path);

      return data.publicUrl;
    }

    return '';
  };

  const fetchEpisodes = async (series: VideoSeries) => {
    setLoadingEpisodes(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('video_episodes')
        .select('*')
        .eq('series_id', series.id)
        .eq('is_published', true)
        .order('episode_number', { ascending: true });

      if (error) throw error;

      const list = data || [];
      setEpisodes(list);
      return list;
    } catch (err) {
      console.error('Video episodes error:', err);
      setError('Episodes load nahi ho paaye.');
      setEpisodes([]);
      return [];
    } finally {
      setLoadingEpisodes(false);
    }
  };

  const openSeries = async (series: VideoSeries) => {
    setSelectedSeries(series);
    setCurrentEpisode(null);
    setVideoUrl('');
    setEpisodes([]);
    setSavedTime(0);

    await fetchEpisodes(series);
  };

  useEffect(() => {
    if (loading || !initialSeriesId || selectedSeries?.id === initialSeriesId) return;
    const match = seriesList.find(item => item.id === initialSeriesId);
    if (match) void openSeries(match);
  }, [initialSeriesId, loading, seriesList, selectedSeries?.id]);

  const recordSeriesView = async (seriesId: string) => {
    if (!seriesId) return;
    try {
      const storageKey = 'storyvoid_video_viewer_key';
      let viewerKey = localStorage.getItem(storageKey);
      if (!viewerKey) {
        viewerKey = typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `viewer-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        localStorage.setItem(storageKey, viewerKey);
      }
      const { data, error } = await supabase.rpc('record_video_series_view', {
        p_series_id: seriesId,
        p_viewer_key: viewerKey
      });
      if (error) throw error;
      if (typeof data === 'number') {
        setViewCounts(previous => ({ ...previous, [seriesId]: data }));
      }
    } catch (err) {
      console.error('Video view tracking error:', err);
    }
  };

  const playEpisode = (
    episode: VideoEpisode,
    resumeTime = 0
  ) => {
    const url = getVideoUrl(episode);

    if (!url) {
      setError('Is episode ka video URL available nahi hai.');
      return;
    }

    setError('');
    countedPlaybackRef.current = false;
    setCurrentEpisode(episode);
    setVideoUrl(url);
    setSavedTime(resumeTime);
  };

  const playNext = () => {
    if (!currentEpisode) return;

    const index = episodes.findIndex(
      item => item.id === currentEpisode.id
    );

    if (index >= 0 && index < episodes.length - 1) {
      playEpisode(episodes[index + 1]);
    }
  };
    const playPrevious = () => {
    if (!currentEpisode) return;

    const index = episodes.findIndex(
      item => item.id === currentEpisode.id
    );

    if (index > 0) {
      playEpisode(episodes[index - 1]);
    }
  };

  const resumeHistory = async (item: WatchHistory) => {
    setSelectedSeries(item.series);
    setCurrentEpisode(null);
    setVideoUrl('');

    const list = await fetchEpisodes(item.series);

    const matchingEpisode = list.find(
      episode => episode.id === item.episode.id
    );

    if (!matchingEpisode) {
      setError('Ye saved episode ab available nahi hai.');
      return;
    }

    playEpisode(matchingEpisode, item.currentTime || 0);
  };

  const backToSeries = () => {
    setCurrentEpisode(null);
    setVideoUrl('');
    setSavedTime(0);
  };

  const backToAllVideos = () => {
    if (onBackToSearch) {
      onBackToSearch();
      return;
    }
    setSelectedSeries(null);
    setCurrentEpisode(null);
    setVideoUrl('');
    setEpisodes([]);
    setError('');
  };

  useEffect(() => {
    const handleHardwareBack = (event: Event) => {
      if (currentEpisode) backToSeries();
      else if (selectedSeries) backToAllVideos();
      else return;
      event.preventDefault();
    };
    window.addEventListener('storyvoid:back', handleHardwareBack);
    return () => window.removeEventListener('storyvoid:back', handleHardwareBack);
  }, [currentEpisode, selectedSeries, onBackToSearch]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return '00:00';

    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const genres = ['All', ...Array.from(new Set(seriesList.map(item => item.genre).filter(Boolean) as string[]))];
  const filteredSeries = selectedGenre === 'All'
    ? seriesList
    : seriesList.filter(item => item.genre === selectedGenre);
  const featuredVideo = seriesList.find(series => series.id === featuredSeriesId) || null;
  const popularSeries = [...seriesList].sort((a, b) =>
    (viewCounts[b.id] || 0) - (viewCounts[a.id] || 0)
  ).slice(0, 15);
  const currentIndex = episodes.findIndex(
    item => item.id === currentEpisode?.id
  );

  if (loading) {
    return (
      <div className="text-center py-12 text-xs text-gray-400">
        Loading video stories...
      </div>
    );
  }

  if (isVideoEnabled === false) {
    return (
      <div className="min-h-[55vh] flex flex-col items-center justify-center text-center px-5">
        <div className="text-5xl mb-4">🎬</div>
        <h2 className="text-lg font-black text-white">
          Video Stories Temporarily Unavailable
        </h2>
        <p className="text-xs text-gray-400 mt-2 max-w-xs">
          Video section abhi maintenance mein hai. Please baad mein try karein.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-20">

      {/* VIDEO PLAYER */}
      {currentEpisode && videoUrl && (
        <div className="space-y-3">
          <button
            onClick={backToSeries}
            className="inline-flex items-center rounded-xl border border-orange-500/60 bg-[#1a151f] px-3 py-2 text-xs font-bold text-orange-400 shadow-sm shadow-orange-950/30 transition-colors hover:border-orange-400 hover:bg-[#211923]"
          >
            ← Back to Episodes
          </button>

          <div className="overflow-hidden rounded-2xl bg-black border border-[#302b39]">
            <video
              key={currentEpisode.id}
              src={videoUrl}
              controls
              controlsList="nodownload"
              disablePictureInPicture
              onContextMenu={event => event.preventDefault()}
              autoPlay
              playsInline
              className="w-full aspect-video bg-black"
              onLoadedMetadata={event => {
                const video = event.currentTarget;

                if (savedTime > 0) {
                  video.currentTime = savedTime;
                  setSavedTime(0);
                }
              }}
              onTimeUpdate={event => {
                if (!selectedSeries) return;

                if (event.currentTarget.currentTime >= 10 && !countedPlaybackRef.current) {
                  countedPlaybackRef.current = true;
                  void recordSeriesView(selectedSeries.id);
                }

                saveHistory(
                  currentEpisode,
                  selectedSeries,
                  event.currentTarget.currentTime
                );
              }}
              onPause={event => {
                if (!selectedSeries) return;

                saveHistory(
                  currentEpisode,
                  selectedSeries,
                  event.currentTarget.currentTime,
                  true
                );
              }}
              onEnded={event => {
                if (selectedSeries) {
                  saveHistory(
                    currentEpisode,
                    selectedSeries,
                    event.currentTarget.duration || 0,
                    true
                  );
                }

                countedPlaybackRef.current = false;
                playNext();
              }}
            />
          </div>

          <div>
            <p className="text-[10px] text-orange-400 font-bold">
              {selectedSeries?.title}
            </p>

            <h2 className="text-sm font-black text-white mt-1">
              Episode {currentEpisode.episode_number}: {currentEpisode.title}
            </h2>

            {currentEpisode.description && (
              <p className="text-xs text-gray-400 mt-2">
                {currentEpisode.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={playPrevious}
              disabled={currentIndex <= 0}
              className="flex-1 rounded-xl bg-[#211c29] border border-[#302b39] py-2.5 text-xs font-bold disabled:opacity-40"
            >
              ⏮ Previous
            </button>

            <button
              onClick={playNext}
              disabled={
                currentIndex < 0 ||
                currentIndex >= episodes.length - 1
              }
              className="flex-1 rounded-xl bg-[#ff741c] py-2.5 text-xs font-bold text-white disabled:opacity-40"
            >
              Next ⏭
            </button>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-black text-gray-300">
              ALL EPISODES ({episodes.length})
            </h3>

            {episodes.map(episode => (
              <button
                key={episode.id}
                onClick={() => playEpisode(episode)}
                className={`w-full flex items-center gap-3 rounded-xl border p-2.5 text-left ${
                  currentEpisode.id === episode.id
                    ? 'border-[#ff741c] bg-[#25180f]'
                    : 'border-[#302b39] bg-[#17141d]'
                }`}
              >
                {episode.thumbnail_url || selectedSeries?.poster_url ? (
                  <img
                    src={
                      episode.thumbnail_url ||
                      selectedSeries?.poster_url ||
                      ''
                    }
                    alt={episode.title}
                    className="w-16 h-12 rounded-lg object-cover"
                  />
                ) : (
                  <div className="w-16 h-12 rounded-lg bg-[#292330] flex items-center justify-center">
                    🎬
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-orange-400">
                    EPISODE {episode.episode_number}
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {episode.title}
                  </p>
                </div>

                <span className="text-orange-400 text-sm">
                  {currentEpisode.id === episode.id ? '▶' : '▷'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
            {/* SELECTED SERIES */}
      {!currentEpisode && selectedSeries && (
        <div className="space-y-4">
          <button
            onClick={backToAllVideos}
            className="inline-flex items-center rounded-xl border border-orange-500/60 bg-[#1a151f] px-3 py-2 text-xs font-bold text-orange-400 shadow-sm shadow-orange-950/30 transition-colors hover:border-orange-400 hover:bg-[#211923]"
          >
            ← All Video Stories
          </button>

          {selectedSeries.poster_url && (
            <img
              src={selectedSeries.poster_url}
              alt={selectedSeries.title}
              className="w-full max-h-64 rounded-2xl object-cover border border-[#302b39]"
            />
          )}

          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block rounded-md bg-[#542b20] text-[#ffbb83] px-2 py-1 text-[9px] font-bold">
              {selectedSeries.genre || 'Video'}
            </span>

            <h2 className="text-lg font-black text-white mt-2">
              {selectedSeries.title}
            </h2>
            <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-400"><span aria-hidden="true">◉</span>{(viewCounts[selectedSeries.id] || 0).toLocaleString()} views</p>

                {selectedSeries.description && (
                  <p className="text-xs text-gray-400 mt-2">
                    {selectedSeries.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => toggleVideoFollow(selectedSeries)}
                className={`shrink-0 rounded-xl px-3 py-2 text-[11px] font-bold border transition-colors ${followedVideoSeriesIds.includes(selectedSeries.id) ? 'border-orange-500 bg-orange-500/15 text-orange-300' : 'border-[#ff741c] bg-[#ff741c] text-white'}`}
              >
                {followedVideoSeriesIds.includes(selectedSeries.id) ? '❤️ Following' : '＋ Follow'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-black text-gray-300">
              EPISODES ({episodes.length})
            </h3>

            {loadingEpisodes ? (
              <p className="text-center text-xs text-gray-400 py-6">
                Loading episodes...
              </p>
            ) : episodes.length === 0 ? (
              <p className="text-center text-xs text-gray-400 py-8">
                Is series ke episodes abhi available nahi hain.
              </p>
            ) : (
              episodes.map(episode => (
                <button
                  key={episode.id}
                  onClick={() => playEpisode(episode)}
                  className="w-full flex items-center gap-3 rounded-xl border border-[#302b39] bg-[#17141d] p-2.5 text-left"
                >
                  {episode.thumbnail_url || selectedSeries.poster_url ? (
                    <img
                      src={
                        episode.thumbnail_url ||
                        selectedSeries.poster_url ||
                        ''
                      }
                      alt={episode.title}
                      className="w-20 h-14 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="w-20 h-14 rounded-lg bg-[#292330] flex items-center justify-center">
                      🎬
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-orange-400">
                      EPISODE {episode.episode_number}
                    </p>
                    <p className="text-xs font-bold text-white truncate">
                      {episode.title}
                    </p>
                    {episode.description && (
                      <p className="text-[10px] text-gray-400 truncate mt-1">
                        {episode.description}
                      </p>
                    )}
                  </div>

                  <span className="text-orange-400 text-lg">▶</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* VIDEO HOME */}
      {!currentEpisode && !selectedSeries && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-white uppercase tracking-wider">
              🎬 Video Stories
            </h2>

            <div className="flex items-center gap-3">
              <button
                onClick={loadVideoSystem}
                className="text-[10px] font-bold text-orange-400 underline"
              >
                Refresh
              </button>
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-red-950/40 border border-red-900 p-3 text-xs text-red-300">
              {error}
            </p>
          )}

          {/* VIDEO PROMO AD */}
          {promoEnabled && promoMediaUrl && (
            <a href={promoLink || undefined} target={promoLink ? "_blank" : undefined} rel={promoLink ? "noopener noreferrer" : undefined} onClick={event => { if (!promoLink) event.preventDefault(); }} className="relative block w-full overflow-hidden rounded-2xl border border-purple-400/40 bg-[#17141d] text-left">
              {/\.(mp4|webm|ogg)(\?|$)/i.test(promoMediaUrl) || promoMediaUrl.toLowerCase().includes('video') ? (
                <video src={promoMediaUrl} autoPlay muted loop playsInline className="h-40 w-full object-cover" />
              ) : (
                <img src={promoMediaUrl} alt={promoTitle || 'Video promo'} className="h-40 w-full object-cover" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 p-3">
                <span className="text-[9px] font-black tracking-widest text-purple-300">📢 VIDEO PROMO</span>
                <p className="mt-1 text-sm font-black text-white">{promoTitle || 'Special Video Promo'}</p>
              </div>
            </a>
          )}

          {/* FEATURED VIDEO */}
          {featuredEnabled && featuredVideo && (
            <button
              onClick={() => openSeries(featuredVideo)}
              className="relative w-full overflow-hidden rounded-2xl border border-[#302b39] bg-[#17141d] text-left"
            >
              {featuredVideo.poster_url ? (
                <img src={featuredVideo.poster_url} alt={featuredVideo.title} className="h-52 w-full object-cover opacity-75" />
              ) : (
                <div className="h-52 w-full bg-gradient-to-br from-[#39251d] to-[#17141d]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4">
                <span className="text-[9px] font-black tracking-widest text-orange-300">FEATURED VIDEO</span>
                <h2 className="mt-1 text-lg font-black text-white">{featuredVideo.title}</h2>
                <p className="mt-1 line-clamp-2 text-xs text-gray-300">{featuredVideo.description || 'Watch this video series on STORYVOID.'}</p>
                <p className="mt-1 flex items-center gap-1 text-[10px] text-gray-300"><span aria-hidden="true">◉</span>{(viewCounts[featuredVideo.id] || 0).toLocaleString()} views</p>
                <span className="mt-3 inline-flex rounded-lg bg-[#ff741c] px-4 py-2 text-xs font-bold text-white">▶ Watch Now</span>
              </div>
            </button>
          )}

          {/* POPULAR VIDEOS: ranked by recorded real playback starts */}
          {popularSeries.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black tracking-wide text-gray-200">POPULAR VIDEOS</h3>
                <span className="text-[9px] text-gray-500">Top 15 · by views</span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory">
                {popularSeries.map((series, index) => (
                  <button key={series.id} onClick={() => openSeries(series)} className="min-w-[31%] w-[31%] snap-start rounded-xl border border-[#302b39] bg-[#17141d] p-1.5 text-left">
                    <div className="relative">
                      {series.poster_url ? <img src={series.poster_url} alt={series.title} className="h-24 w-full rounded-lg object-cover" /> : <div className="flex h-24 items-center justify-center rounded-lg bg-[#25202c]">🎬</div>}
                      <span className="absolute left-1 top-1 rounded bg-black/75 px-1.5 py-1 text-[8px] font-black text-orange-300">#{index + 1}</span>
                    </div>
                    <p className="mt-1.5 truncate text-[11px] font-bold text-white">{series.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[8px] text-gray-400"><span aria-hidden="true">◉</span>{(viewCounts[series.id] || 0).toLocaleString()} views</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* GENRE FILTER */}
          <section className="space-y-2">
            <h3 className="text-xs font-black tracking-wide text-gray-200">EXPLORE BY GENRE</h3>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {genres.map(genre => (
                <button key={genre} onClick={() => setSelectedGenre(genre)} className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-bold ${selectedGenre === genre ? 'border-orange-500 bg-orange-500 text-white' : 'border-[#302b39] bg-[#17141d] text-gray-300'}`}>
                  {genre}
                </button>
              ))}
            </div>
          </section>

          {/* SERIES LIST */}
          {seriesList.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <p className="text-3xl">🎬</p>
              <p className="text-xs text-gray-400">
                Abhi koi video series available nahi hai.
              </p>
              <p className="text-[10px] text-gray-500">
                New videos publish hone par yahan dikhengi.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {Array.from({ length: Math.ceil(filteredSeries.length / 5) }, (_, rowIndex) => (
                <div key={rowIndex} className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory">
                  {filteredSeries.slice(rowIndex * 5, rowIndex * 5 + 5).map(series => (
                    <button
                      key={series.id}
                      onClick={() => openSeries(series)}
                      className="min-w-[31%] w-[31%] snap-start rounded-xl border border-[#302b39] bg-[#17141d] p-1.5 text-left overflow-hidden hover:border-orange-500 transition-all"
                    >
                      {series.poster_url ? (
                        <img src={series.poster_url} alt={series.title} className="w-full h-28 rounded-lg object-cover" />
                      ) : (
                        <div className="w-full h-28 rounded-lg bg-[#25202c] flex items-center justify-center text-2xl">🎬</div>
                      )}
                      <span className="inline-block mt-1.5 rounded-md bg-[#542b20] text-[#ffbb83] px-1.5 py-0.5 text-[8px] font-bold">
                        {series.genre || 'Video'}
                      </span>
                      <h3 className="text-[11px] font-bold text-white mt-1 truncate">{series.title}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[9px] text-gray-400"><span aria-hidden="true">◉</span>{(viewCounts[series.id] || 0).toLocaleString()} views</p>
                      <p className="text-[9px] text-gray-400 mt-0.5 line-clamp-2">
                        {series.description || 'Watch this video series.'}
                      </p>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
          {seriesList.length > 0 && filteredSeries.length === 0 && (
            <p className="py-8 text-center text-xs text-gray-400">Is genre mein abhi videos available nahi hain.</p>
          )}
        </>
      )}

      {error && (currentEpisode || selectedSeries) && (
        <p className="rounded-xl bg-red-950/40 border border-red-900 p-3 text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
};
