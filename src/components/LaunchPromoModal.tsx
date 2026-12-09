
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

interface Promo {
  slot: number;
  image_url: string;
  target_url?: string | null;
  poster_width?: number;
  image_fit?: 'contain' | 'cover';
}

interface Props {
  onClose: () => void;
}

export const LaunchPromoModal: React.FC<Props> = ({ onClose }) => {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadPromos = async () => {
      const { data, error } = await supabase
        .from('launch_promotions')
        .select('slot,image_url,target_url,poster_width,image_fit')
        .eq('is_active', true)
        .order('slot', { ascending: true });

      if (!active) return;

      if (error) {
        console.error('Launch poster error:', error);
      } else {
        setPromos(
          (data || []).filter(
            (item: Promo) => item.image_url
          )
        );
      }

      setLoading(false);
    };

    loadPromos();

    return () => {
      active = false;
    };
  }, []);

  if (loading || promos.length === 0) return null;

  const currentPromo = promos[currentIndex];

  const handleClosePoster = () => {
    if (currentIndex < promos.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const posterWidth = Math.min(
    100,
    Math.max(60, currentPromo.poster_width ?? 100)
  );

  const posterImage = (
    <img
      src={currentPromo.image_url}
      alt="Promotion poster"
      className="block w-full h-full"
      style={{
        objectFit: currentPromo.image_fit === 'cover'
          ? 'cover'
          : 'contain',
      }}
    />
  );

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 px-3 py-5">

      <div
        className="relative transition-all duration-200"
        style={{
          width: `${posterWidth}%`,
          maxWidth: '420px',
        }}
      >

        {/* CLOSE / NEXT POSTER */}
        <button
          onClick={handleClosePoster}
          aria-label="Close poster"
          className="absolute -right-2 -top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[#25212d] border border-white/20 text-white text-3xl shadow-xl active:scale-90"
        >
          ×
        </button>

        {/* POSTER - LINK OPTIONAL */}
        <div
          key={currentPromo.slot}
          className="w-full overflow-hidden rounded-xl"
          style={{
            aspectRatio: '3 / 4',
            maxHeight: '78vh',
          }}
        >
          {currentPromo.target_url?.trim() ? (
            <a
              href={currentPromo.target_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full h-full"
            >
              {posterImage}
            </a>
          ) : (
            posterImage
          )}
        </div>

      </div>
    </div>
  );
};
          
