
import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

interface LibraryViewProps {
  series: any[];
  onSelectStory: (title: string) => void;
  onEpisodeClick: (ep: any, playlist: any[]) => void;
  onOpenTab: (tab: 'video' | 'reads') => void;
  userEmail?: string;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  series,
  onSelectStory,
  onEpisodeClick,
  onOpenTab,
  userEmail,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'following' | 'history'>('following');
  const [searchQuery, setSearchQuery] = useState('');
  const [videoSeries, setVideoSeries] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [loadingSearchCatalogs, setLoadingSearchCatalogs] = useState(false);
  const [followedSeriesIds, setFollowedSeriesIds] = useState<string[]>([]);
  const [followedVideoSeriesIds, setFollowedVideoSeriesIds] = useState<string[]>([]);
  const [followedBookIds, setFollowedBookIds] = useState<string[]>([]);
  const [historyEpisodes, setHistoryEpisodes] = useState<any[]>([]);
  const [videoHistory, setVideoHistory] = useState<any[]>([]);
  const [readHistory, setReadHistory] = useState<any[]>([]);
  const [loadingMediaHistory, setLoadingMediaHistory] = useState(false);
  const [loadingFollows, setLoadingFollows] = useState(true);
  const [followError, setFollowError] = useState('');

  // LOAD VIDEO AND READ CATALOGS FOR LIBRARY SEARCH
  useEffect(() => {
    let active = true;
    const loadCatalogs = async () => {
      setLoadingSearchCatalogs(true);
      try {
        const [videos, reads] = await Promise.all([
          supabase.from('video_series')
            .select('id,title,genre,description,poster_url')
            .eq('is_published', true)
            .order('created_at', { ascending: false }),
          supabase.from('books')
            .select('id,title,genre,description,cover_url')
            .eq('is_published', true)
            .order('created_at', { ascending: false }),
        ]);
        if (videos.error) throw videos.error;
        if (reads.error) throw reads.error;
        if (active) {
          setVideoSeries(videos.data || []);
          setBooks(reads.data || []);
        }
      } catch (error) {
        console.error('Library search catalog error:', error);
      } finally {
        if (active) setLoadingSearchCatalogs(false);
      }
    };
    void loadCatalogs();
    return () => { active = false; };
  }, []);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const matchesSearch = (...values: any[]) =>
    !normalizedSearch || values.some(value =>
      String(value || '').toLowerCase().includes(normalizedSearch)
    );
  const matchingStories = series.filter((item: any) =>
    matchesSearch(item.title, item.genre, item.description)
  );
  const matchingVideos = videoSeries.filter((item: any) =>
    matchesSearch(item.title, item.genre, item.description)
  );
  const matchingReads = books.filter((item: any) =>
    matchesSearch(item.title, item.genre, item.description)
  );

  // LOAD FOLLOWED READS BOOKS FROM THE SAME USER'S LOCAL LIBRARY
  useEffect(() => {
    let active = true;
    const loadReadsFollows = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const userId = data.user?.id;
        const saved = userId ? localStorage.getItem(`storyvoid_reads_follows_${userId}`) : null;
        const parsed = saved ? JSON.parse(saved) : [];
        if (active) setFollowedBookIds(Array.isArray(parsed) ? parsed : []);
      } catch (error) {
        console.error('Library Reads follows loading error:', error);
        if (active) setFollowedBookIds([]);
      }
    };
    void loadReadsFollows();
    return () => { active = false; };
  }, [userEmail]);

  // LOAD FOLLOWED VIDEO SERIES FROM THE SAME USER'S LOCAL LIBRARY
  useEffect(() => {
    try {
      const key = `storyvoid_video_follows_${(userEmail || 'guest').trim().toLowerCase()}`;
      const saved = localStorage.getItem(key);
      const parsed = saved ? JSON.parse(saved) : [];
      setFollowedVideoSeriesIds(Array.isArray(parsed) ? parsed : []);
    } catch (error) {
      console.error('Library video follows loading error:', error);
      setFollowedVideoSeriesIds([]);
    }
  }, [userEmail]);

  // LOAD FOLLOWED STORIES
  useEffect(() => {
    let active = true;

    const loadLibrary = async () => {
      setLoadingFollows(true);
      setFollowError('');

      try {
        const { data: userData, error: userError } =
          await supabase.auth.getUser();

        if (userError) throw userError;

        const userId = userData.user?.id;

        if (!userId) {
          if (active) {
            setFollowedSeriesIds([]);
            setLoadingFollows(false);
          }
          return;
        }

        const { data, error } = await supabase
          .from('story_follows')
          .select('series_id')
          .eq('user_id', userId);

        if (error) throw error;

        if (active) {
          setFollowedSeriesIds(
            (data || []).map((item: any) => item.series_id)
          );
        }
      } catch (error: any) {
        console.error('Library follows loading error:', error);

        if (active) {
          setFollowError(
            error.message || 'Could not load followed stories.'
          );
        }
      } finally {
        if (active) setLoadingFollows(false);
      }
    };

    loadLibrary();

    return () => {
      active = false;
    };
  }, []);

  // UPDATE FOLLOWS WHEN AUTH CHANGES
  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange(
      () => {
        supabase.auth.getUser().then(({ data }) => {
          const userId = data.user?.id;

          if (!userId) {
            setFollowedSeriesIds([]);
            return;
          }

          supabase
            .from('story_follows')
            .select('series_id')
            .eq('user_id', userId)
            .then(({ data: follows, error }) => {
              if (!error) {
                setFollowedSeriesIds(
                  (follows || []).map((item: any) => item.series_id)
                );
              }
            });
        });
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const followedSeriesList = series.filter((story: any) =>
    followedSeriesIds.includes(story.series_id)
  );
  const followedVideoSeriesList = videoSeries.filter((item: any) =>
    followedVideoSeriesIds.includes(item.id)
  );
  const followedBooksList = books.filter((item: any) =>
    followedBookIds.includes(item.id)
  );

  // LOAD AUDIO, VIDEO AND READ HISTORY
  useEffect(() => {
    let active = true;
    const loadAllHistory = async () => {
      setHistoryEpisodes([]);
      setVideoHistory([]);
      setReadHistory([]);
      setLoadingMediaHistory(true);
      try {
        const normalizedEmail = (userEmail || 'guest').trim().toLowerCase();
        const audioSaved = localStorage.getItem(`storyvoid_history_${normalizedEmail}`);
        const videoSaved = localStorage.getItem(`storyvoid_video_history_${normalizedEmail}`);
        const audioItems = audioSaved ? JSON.parse(audioSaved) : [];
        const videoItems = videoSaved ? JSON.parse(videoSaved) : [];
        const limitedAudioItems = Array.isArray(audioItems) ? audioItems.slice(0, 10) : [];
        const limitedVideoItems = Array.isArray(videoItems) ? videoItems.slice(0, 10) : [];
        if (audioSaved && Array.isArray(audioItems) && audioItems.length > 10) {
          localStorage.setItem(`storyvoid_history_${normalizedEmail}`, JSON.stringify(limitedAudioItems));
        }
        if (videoSaved && Array.isArray(videoItems) && videoItems.length > 10) {
          localStorage.setItem(`storyvoid_video_history_${normalizedEmail}`, JSON.stringify(limitedVideoItems));
        }
        if (active) {
          setHistoryEpisodes(limitedAudioItems);
          setVideoHistory(limitedVideoItems);
        }

        const { data: authData } = await supabase.auth.getUser();
        const userId = authData.user?.id;
        if (userId) {
          const { data: progress, error } = await supabase
            .from('book_reading_progress')
            .select('book_id,chapter_id,page_number,updated_at')
            .eq('user_id', userId)
            .order('updated_at', { ascending: false })
            .limit(10);
          if (error) throw error;
          const rows = progress || [];
          if (rows.length) {
            const bookIds = [...new Set(rows.map((item: any) => item.book_id))];
            const chapterIds = [...new Set(rows.map((item: any) => item.chapter_id))];
            const [bookResult, chapterResult] = await Promise.all([
              supabase.from('books').select('id,title,cover_url').in('id', bookIds),
              supabase.from('book_chapters').select('id,title,chapter_number').in('id', chapterIds),
            ]);
            if (bookResult.error) throw bookResult.error;
            if (chapterResult.error) throw chapterResult.error;
            const bookMap = new Map((bookResult.data || []).map((item: any) => [item.id, item]));
            const chapterMap = new Map((chapterResult.data || []).map((item: any) => [item.id, item]));
            if (active) setReadHistory(rows.map((item: any) => ({
              ...item,
              book: bookMap.get(item.book_id),
              chapter: chapterMap.get(item.chapter_id),
            })).filter((item: any) => item.book && item.chapter));
          }
        }
      } catch (err) {
        console.error('Error loading library media history:', err);
      } finally {
        if (active) setLoadingMediaHistory(false);
      }
    };
    void loadAllHistory();
    return () => { active = false; };
  }, [userEmail]);

  return (
    <div className="space-y-4 pb-20">
      <h2 className="text-sm font-black text-white uppercase tracking-wider">
        My Library
      </h2>

      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">⌕</span>
        <input
          type="search"
          value={searchQuery}
          onChange={event => setSearchQuery(event.target.value)}
          placeholder="Search stories, videos, reads..."
          aria-label="Search library stories, videos and reads"
          className="w-full rounded-xl border border-gray-800 bg-[#16131c] py-3 pl-9 pr-10 text-xs text-white outline-none placeholder:text-gray-500 focus:border-orange-500"
        />
        {searchQuery && (
          <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-gray-400">×</button>
        )}
      </div>

      {normalizedSearch ? (
        <div className="space-y-4">
          {loadingSearchCatalogs ? (
            <p className="py-8 text-center text-xs text-gray-400">Searching your library...</p>
          ) : (
            <>
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">Stories ({matchingStories.length})</h3>
                {matchingStories.length ? (
                  <div className="grid grid-cols-3 gap-2">
                    {matchingStories.map((item: any) => (
                      <button key={item.series_id} onClick={() => onSelectStory(item.title)}
                        className="rounded-xl border border-gray-800 bg-[#16131c] p-2 text-left">
                        {item.cover_url || item.poster_url ? <img src={item.cover_url || item.poster_url} alt="" className="h-24 w-full rounded-lg object-cover"/> : <div className="h-24 rounded-lg bg-[#211c27] flex items-center justify-center">🎧</div>}
                        <p className="mt-2 line-clamp-2 text-[10px] font-bold">{item.title}</p>
                      </button>
                    ))}
                  </div>
                ) : <p className="text-[10px] text-gray-500">No matching stories.</p>}
              </section>
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">Videos ({matchingVideos.length})</h3>
                {matchingVideos.length ? (
                  <div className="grid grid-cols-3 gap-2">
                    {matchingVideos.map((item: any) => (
                      <button key={item.id} onClick={() => onOpenTab('video')}
                        className="rounded-xl border border-gray-800 bg-[#16131c] p-2 text-left">
                        {item.poster_url ? <img src={item.poster_url} alt="" className="h-24 w-full rounded-lg object-cover"/> : <div className="h-24 rounded-lg bg-[#211c27] flex items-center justify-center">▶</div>}
                        <p className="mt-2 line-clamp-2 text-[10px] font-bold">{item.title}</p>
                      </button>
                    ))}
                  </div>
                ) : <p className="text-[10px] text-gray-500">No matching videos.</p>}
              </section>
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">Reads ({matchingReads.length})</h3>
                {matchingReads.length ? (
                  <div className="grid grid-cols-3 gap-2">
                    {matchingReads.map((item: any) => (
                      <button key={item.id} onClick={() => onOpenTab('reads')}
                        className="rounded-xl border border-gray-800 bg-[#16131c] p-2 text-left">
                        {item.cover_url ? <img src={item.cover_url} alt="" className="h-24 w-full rounded-lg object-cover"/> : <div className="h-24 rounded-lg bg-[#211c27] flex items-center justify-center">📖</div>}
                        <p className="mt-2 line-clamp-2 text-[10px] font-bold">{item.title}</p>
                      </button>
                    ))}
                  </div>
                ) : <p className="text-[10px] text-gray-500">No matching reads.</p>}
              </section>
            </>
          )}
        </div>
      ) : (
      <>
      <div className="flex gap-2 border-b border-gray-800 pb-2">
        <button
          onClick={() => setActiveSubTab('following')}
          className={`text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSubTab === 'following'
              ? 'bg-[#ff741c] text-white'
              : 'bg-[#16131c] text-gray-400 hover:text-white'
          }`}
        >
          ❤️ Following ({followedSeriesList.length + followedVideoSeriesList.length})
        </button>

        <button
          onClick={() => setActiveSubTab('history')}
          className={`text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSubTab === 'history'
              ? 'bg-[#ff741c] text-white'
              : 'bg-[#16131c] text-gray-400 hover:text-white'
          }`}
        >
          🕒 History ({historyEpisodes.length + videoHistory.length + readHistory.length})
        </button>
      </div>

      {activeSubTab === 'following' ? (
        loadingFollows ? (
          <div className="text-center py-12">
            <p className="text-xs text-gray-400">
              Loading your followed stories...
            </p>
          </div>
        ) : followError ? (
          <div className="text-center py-12 space-y-2">
            <p className="text-xs text-red-400">{followError}</p>
            <button
              onClick={() => window.location.reload()}
              className="text-xs text-orange-400 font-bold"
            >
              Try again
            </button>
          </div>
        ) : followedSeriesList.length === 0 && followedVideoSeriesList.length === 0 && followedBooksList.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <p className="text-2xl">🤍</p>
            <p className="text-xs text-gray-400">
              No followed series yet.
            </p>
            <p className="text-[10px] text-gray-500">
              Go to home and follow your favorite stories!
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {followedSeriesList.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">🎧 Audio Stories ({followedSeriesList.length})</h3>
                <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
            {followedSeriesList.map((story: any) => (
              <button
                key={story.series_id}
                onClick={() => onSelectStory(story.title)}
                className="w-36 shrink-0 snap-start rounded-xl border border-gray-800 bg-[#16131c] p-2.5 text-left overflow-hidden cursor-pointer hover:border-orange-500 transition-all shadow-md"
              >
                <img
                  src={story.cover_url || story.poster_url || ''}
                  alt={story.title}
                  className="w-full h-32 rounded-lg object-cover border border-gray-800"
                />

                <span className="inline-block mt-2 bg-orange-950 text-orange-300 px-2 py-0.5 rounded text-[9px] font-bold">
                  {story.genre || 'Drama'}
                </span>

                <h3 className="font-bold text-xs mt-1 truncate text-white">
                  {story.title}
                </h3>

                <p className="text-[10px] text-gray-400">
                  {story.episodesCount} Episodes
                </p>
              </button>
            ))}
                </div>
              </section>
            )}
            {followedBooksList.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">📖 Reads Books ({followedBooksList.length})</h3>
                <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
                  {followedBooksList.map((item: any) => (
                    <button key={item.id} onClick={() => onOpenTab('reads')}
                      className="w-36 shrink-0 snap-start rounded-xl border border-gray-800 bg-[#16131c] p-2.5 text-left overflow-hidden cursor-pointer hover:border-orange-500 transition-all shadow-md">
                      {item.cover_url ? <img src={item.cover_url} alt={item.title} className="w-full h-32 rounded-lg object-cover border border-gray-800"/> : <div className="w-full h-32 rounded-lg bg-[#211c27] flex items-center justify-center">📖</div>}
                      <h3 className="font-bold text-xs mt-2 truncate text-white">{item.title}</h3>
                      <p className="text-[10px] text-orange-400 mt-1">{item.genre || 'Reads'}</p>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {followedVideoSeriesList.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">🎬 Video Series ({followedVideoSeriesList.length})</h3>
                <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
                  {followedVideoSeriesList.map((item: any) => (
                    <button key={item.id} onClick={() => onOpenTab('video')}
                      className="w-36 shrink-0 snap-start rounded-xl border border-gray-800 bg-[#16131c] p-2.5 text-left overflow-hidden cursor-pointer hover:border-orange-500 transition-all shadow-md">
                      {item.poster_url ? <img src={item.poster_url} alt={item.title} className="w-full h-32 rounded-lg object-cover border border-gray-800"/> : <div className="w-full h-32 rounded-lg bg-[#211c27] flex items-center justify-center">🎬</div>}
                      <span className="inline-block mt-2 bg-orange-950 text-orange-300 px-2 py-0.5 rounded text-[9px] font-bold">{item.genre || 'Video'}</span>
                      <h3 className="font-bold text-xs mt-1 truncate text-white">{item.title}</h3>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )
      ) : (
        loadingMediaHistory ? (
          <p className="py-8 text-center text-xs text-gray-400">Loading your history...</p>
        ) : historyEpisodes.length === 0 && videoHistory.length === 0 && readHistory.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <p className="text-2xl">🕒</p>
            <p className="text-xs text-gray-400">No listening, watching or reading history yet.</p>
            <p className="text-[10px] text-gray-500">Play a story, watch a video or read a book to see it here.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {historyEpisodes.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">🎧 Audio History ({historyEpisodes.length})</h3>
                {historyEpisodes.map((ep: any, idx: number) => (
                  <div key={ep.id || idx} className="p-3 rounded-xl border border-gray-800 bg-[#16131c] flex justify-between items-center w-full shadow-md">
                    <div className="space-y-0.5 pr-2 flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">{ep.episode_title || ep.title}</h4>
                      <p className="text-[10px] text-gray-400 truncate">{ep.title}</p>
                    </div>
                    <button onClick={() => onEpisodeClick(ep, [ep])} className="text-[11px] font-bold px-3.5 py-1.5 rounded-xl bg-[#ff741c] text-white shrink-0">▶ Play</button>
                  </div>
                ))}
              </section>
            )}
            {videoHistory.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">🎬 Video History ({videoHistory.length})</h3>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {videoHistory.slice(0, 10).map((item: any, idx: number) => (
                    <button key={item.episode?.id || idx} onClick={() => onOpenTab('video')}
                      className="w-36 shrink-0 rounded-xl border border-gray-800 bg-[#16131c] p-2 text-left">
                      {item.episode?.thumbnail_url || item.series?.poster_url ? <img src={item.episode?.thumbnail_url || item.series?.poster_url} alt="" className="h-20 w-full rounded-lg object-cover"/> : <div className="flex h-20 w-full items-center justify-center rounded-lg bg-[#211c27]">▶</div>}
                      <span className="mt-2 block truncate text-[10px] font-bold text-white">{item.series?.title || 'Video series'}</span>
                      <span className="block truncate text-[10px] text-gray-400">Episode {item.episode?.episode_number || ''}: {item.episode?.title || 'Video episode'}</span>
                      <span className="mt-1 block text-[9px] text-orange-400">Resume · {Math.floor((item.currentTime || 0) / 60)}:{String(Math.floor((item.currentTime || 0) % 60)).padStart(2, '0')}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {readHistory.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-xs font-extrabold text-white">📖 Reads History ({readHistory.length})</h3>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {readHistory.slice(0, 10).map((item: any) => (
                    <button key={item.book_id} onClick={() => onOpenTab('reads')}
                      className="w-36 shrink-0 rounded-xl border border-gray-800 bg-[#16131c] p-2 text-left">
                      {item.book.cover_url ? <img src={item.book.cover_url} alt="" className="h-28 w-full rounded-lg object-cover"/> : <div className="flex h-28 w-full items-center justify-center rounded-lg bg-[#211c27]">📖</div>}
                      <span className="mt-2 block line-clamp-2 text-[10px] font-bold text-white">{item.book.title}</span>
                      <span className="mt-1 block text-[9px] text-orange-400">Continue reading →</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )
      )}
      </>
      )}
    </div>
  );
};
      
