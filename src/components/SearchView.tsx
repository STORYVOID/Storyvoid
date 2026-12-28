import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';

type SearchCategory = 'All' | 'Stories' | 'Episodes' | 'Videos' | 'Reads';

interface SearchViewProps {
  stories: any[];
  series?: any[];
  onEpisodeClick: (episode: any, playlist: any[]) => void;
  onSelectStory: (title: string) => void;
  onOpenTab: (tab: 'video' | 'reads') => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  stories,
  series = [],
  onEpisodeClick,
  onSelectStory,
  onOpenTab,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('All');
  const [videoSeries, setVideoSeries] = useState<any[]>([]);
  const [books, setBooks] = useState<any[]>([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);

  useEffect(() => {
    let active = true;
    const loadCatalogs = async () => {
      setLoadingCatalogs(true);
      try {
        const [videosResult, booksResult] = await Promise.all([
          supabase.from('video_series')
            .select('id,title,genre,description,poster_url')
            .eq('is_published', true)
            .order('created_at', { ascending: false }),
          supabase.from('books')
            .select('id,title,genre,description,cover_url')
            .eq('is_published', true)
            .order('created_at', { ascending: false }),
        ]);
        if (!active) return;
        if (videosResult.error) throw videosResult.error;
        if (booksResult.error) throw booksResult.error;
        setVideoSeries(videosResult.data || []);
        setBooks(booksResult.data || []);
      } catch (error) {
        console.error('Search catalog loading error:', error);
      } finally {
        if (active) setLoadingCatalogs(false);
      }
    };
    void loadCatalogs();
    return () => { active = false; };
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const matches = (...values: any[]) =>
    !normalizedQuery || values.some(value =>
      String(value || '').toLowerCase().includes(normalizedQuery)
    );

  const audioSeries = useMemo(() => {
    if (series.length) return series;
    const grouped = new Map<string, any>();
    stories.forEach(episode => {
      const key = episode.series_id ? String(episode.series_id) : String(episode.title || '');
      if (!grouped.has(key)) {
        grouped.set(key, {
          title: episode.title || 'Untitled Story',
          genre: episode.genre || 'Drama',
          description: episode.description || '',
          poster_url: episode.poster_url || episode.cover_url || '',
          episodes: [],
          episodesCount: 0,
        });
      }
      const item = grouped.get(key);
      item.episodes.push(episode);
      item.episodesCount += 1;
    });
    return Array.from(grouped.values());
  }, [series, stories]);

  const storyResults = audioSeries.filter(item =>
    matches(item.title, item.genre, item.description)
  );
  const episodeResults = stories.filter(item =>
    matches(item.episode_title, item.name, item.episode_name, item.title, item.description)
  );
  const videoResults = videoSeries.filter(item =>
    matches(item.title, item.genre, item.description)
  );
  const readResults = books.filter(item =>
    matches(item.title, item.genre, item.description)
  );

  const show = (type: SearchCategory) => category === 'All' || category === type;
  const totalResults =
    (show('Stories') ? storyResults.length : 0) +
    (show('Episodes') ? episodeResults.length : 0) +
    (show('Videos') ? videoResults.length : 0) +
    (show('Reads') ? readResults.length : 0);

  const imageClass = 'h-24 w-full rounded-lg border border-white/10 bg-[#211c27] object-cover';
  const cardClass = 'min-w-0 rounded-xl border border-white/10 bg-[#17141d] p-2.5 text-left transition hover:border-orange-500/60';

  return (
    <div className="space-y-4 px-1 pb-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-orange-400">DISCOVER STORYVOID</p>
        <h2 className="mt-1 text-xl font-black text-white">Search anything</h2>
        <p className="mt-1 text-xs text-gray-400">Find stories, episodes, video series and books in one place.</p>
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">⌕</span>
        <input
          type="search"
          value={searchQuery}
          onChange={event => setSearchQuery(event.target.value)}
          placeholder="Search titles, genres, episodes..."
          aria-label="Search all Storyvoid content"
          className="w-full rounded-xl border border-white/10 bg-[#17141d] py-3.5 pl-10 pr-10 text-sm text-white outline-none placeholder:text-gray-500 focus:border-orange-500"
        />
        {searchQuery && (
          <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-gray-400">×</button>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
        {(['All', 'Stories', 'Episodes', 'Videos', 'Reads'] as SearchCategory[]).map(item => (
          <button key={item} type="button" onClick={() => setCategory(item)}
            className={`shrink-0 rounded-full border px-3.5 py-2 text-[11px] font-bold transition ${category === item ? 'border-orange-500 bg-orange-500 text-white' : 'border-white/10 bg-[#17141d] text-gray-400'}`}>
            {item}
          </button>
        ))}
      </div>

      {loadingCatalogs && <p className="py-3 text-center text-xs text-gray-500">Loading videos and reads...</p>}

      {!loadingCatalogs && normalizedQuery && totalResults === 0 && (
        <div className="rounded-2xl border border-white/10 bg-[#17141d] px-5 py-10 text-center">
          <div className="text-3xl">⌕</div>
          <p className="mt-2 text-sm font-bold text-white">No results found</p>
          <p className="mt-1 text-xs text-gray-500">Try another title, genre or keyword.</p>
        </div>
      )}

      {show('Stories') && storyResults.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold text-white">Audio Stories</h3><span className="text-[10px] text-gray-500">{storyResults.length} found</span></div>
          <div className="grid grid-cols-3 gap-2">
            {storyResults.map((item, index) => (
              <button key={item.series_id || item.title || index} type="button" onClick={() => onSelectStory(item.title)} className={cardClass}>
                {item.poster_url ? <img src={item.poster_url} alt="" className={imageClass}/> : <div className={imageClass + ' flex items-center justify-center text-2xl'}>🎧</div>}
                <p className="mt-2 line-clamp-2 text-[11px] font-bold text-white">{item.title}</p>
                <p className="mt-1 truncate text-[9px] text-gray-400">{item.genre || 'Story'} · {item.episodesCount || item.episodes?.length || 0} eps</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {show('Episodes') && episodeResults.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold text-white">Episodes</h3><span className="text-[10px] text-gray-500">{episodeResults.length} found</span></div>
          <div className="space-y-2">
            {episodeResults.map((episode, index) => {
              const parent = audioSeries.find(item =>
                item.episodes?.some((entry: any) => entry.id === episode.id)
              );
              const playlist = parent?.episodes || [episode];
              return (
                <button key={episode.id || index} type="button" onClick={() => onEpisodeClick(episode, playlist)}
                  className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-[#17141d] p-2.5 text-left hover:border-orange-500/50">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-lg">♫</div>
                  <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-white">{episode.episode_title || episode.name || episode.episode_name || episode.title || 'Episode'}</span><span className="mt-1 block truncate text-[10px] text-gray-400">{parent?.title || episode.title || 'Audio Story'}</span></span>
                  <span className="text-xs text-orange-400">▶</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {show('Videos') && videoResults.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold text-white">Video Series</h3><span className="text-[10px] text-gray-500">{videoResults.length} found</span></div>
          <div className="grid grid-cols-3 gap-2">
            {videoResults.map(item => (
              <button key={item.id} type="button" onClick={() => onOpenTab('video')} className={cardClass}>
                {item.poster_url ? <img src={item.poster_url} alt="" className={imageClass}/> : <div className={imageClass + ' flex items-center justify-center text-2xl'}>▶</div>}
                <p className="mt-2 line-clamp-2 text-[11px] font-bold text-white">{item.title}</p>
                <p className="mt-1 truncate text-[9px] text-gray-400">{item.genre || 'Video'}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {show('Reads') && readResults.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between"><h3 className="text-sm font-extrabold text-white">Reads & Books</h3><span className="text-[10px] text-gray-500">{readResults.length} found</span></div>
          <div className="grid grid-cols-3 gap-2">
            {readResults.map(item => (
              <button key={item.id} type="button" onClick={() => onOpenTab('reads')} className={cardClass}>
                {item.cover_url ? <img src={item.cover_url} alt="" className={imageClass}/> : <div className={imageClass + ' flex items-center justify-center text-2xl'}>📖</div>}
                <p className="mt-2 line-clamp-2 text-[11px] font-bold text-white">{item.title}</p>
                <p className="mt-1 truncate text-[9px] text-gray-400">{item.genre || 'Book'}</p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
