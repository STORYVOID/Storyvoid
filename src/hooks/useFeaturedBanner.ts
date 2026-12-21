
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

const TABLE = 'home_featured_banner';

interface FeaturedBannerSettings {
  storyTitle: string;
  imageUrl: string;
  isEnabled: boolean;
}

const DEFAULT_SETTINGS: FeaturedBannerSettings = {
  storyTitle: '',
  imageUrl: '',
  isEnabled: true,
};

export const useFeaturedBanner = () => {
  const [settings, setSettings] =
    useState<FeaturedBannerSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const fetchBanner = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from(TABLE)
        .select('story_title, image_url, is_enabled')
        .eq('id', 1)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          storyTitle: data.story_title || '',
          imageUrl: data.image_url || '',
          isEnabled: data.is_enabled !== false,
        });
      }
    } catch (error) {
      console.error('Featured banner loading error:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBanner();

    const channel = supabase
      .channel('home-featured-banner-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: TABLE,
        },
        () => {
          fetchBanner();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchBanner]);

  const saveBanner = useCallback(
    async (storyTitle: string, imageUrl: string, isEnabled: boolean) => {
      const { error } = await supabase
        .from(TABLE)
        .upsert(
          {
            id: 1,
            story_title: storyTitle.trim(),
            image_url: imageUrl.trim(),
            is_enabled: isEnabled,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

      if (error) throw error;

      setSettings({
        storyTitle: storyTitle.trim(),
        imageUrl: imageUrl.trim(),
        isEnabled,
      });
    },
    []
  );

  return {
    ...settings,
    loading,
    saveBanner,
    refreshBanner: fetchBanner,
  };
};
