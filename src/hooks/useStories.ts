
import { useCallback, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';

export const useStories = () => {
  const [stories, setStories] = useState<any[]>([]);
  const [loadingStories, setLoadingStories] = useState(false);

  const fetchStories = useCallback(async () => {
    try {
      setLoadingStories(true);

      const { data, error } = await supabase
        .from('stories')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;

      setStories(data || []);
    } catch (error) {
      console.error('Stories loading error:', error);
    } finally {
      setLoadingStories(false);
    }
  }, []);

  const series = useMemo(() => {
    const groupedStories = stories.reduce(
      (groups: Record<string, any>, episode: any) => {
        const title = episode.title || 'Untitled Story';

        // Prefer database series_id; fallback for any older row
        const groupKey = episode.series_id
          ? String(episode.series_id)
          : `title:${title.trim().toLowerCase()}`;

        if (!groups[groupKey]) {
          groups[groupKey] = {
            series_id: episode.series_id || null,
            title,
            genre: episode.genre || 'Drama',
            description: episode.description || '',
            created_at: episode.created_at || '',
            poster_url: episode.poster_url || episode.cover_url || '',
            cover_url: episode.cover_url || episode.poster_url || '',
            episodes: [],
          };
        }

        groups[groupKey].episodes.push(episode);

        if (
          new Date(episode.created_at || 0).getTime() >
          new Date(groups[groupKey].created_at || 0).getTime()
        ) {
          groups[groupKey].created_at = episode.created_at || '';
        }

        return groups;
      },
      {}
    );

    return Object.values(groupedStories)
      .map((story: any) => {
        const sortedEpisodes = [...story.episodes].sort(
        (a: any, b: any) => {
          const numA = Number(a.episode_number) || 0;
          const numB = Number(b.episode_number) || 0;

          if (numA !== numB) {
            return numA - numB;
          }

          return (
            new Date(a.created_at || 0).getTime() -
            new Date(b.created_at || 0).getTime()
          );
        }
      );

        return {
          ...story,
          episodes: sortedEpisodes,
          episodesCount: sortedEpisodes.length,
        };
      })
      .sort((a: any, b: any) =>
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
      );
  }, [stories]);

  return {
    stories,
    setStories,
    loadingStories,
    fetchStories,
    series,
  };
};
                              
