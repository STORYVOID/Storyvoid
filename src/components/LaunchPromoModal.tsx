
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

interface Promo {
  slot: number;
  image_url: string;
  target_url: string;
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
        .select('slot,image_url,target_url')
        .eq('is_active', true)
        .order('slot', { ascending: true });

      if (!active) return;

      if (error) {
        console.error(error);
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

  // X closes current poster and opens the next one
  const handleClosePoster = () => {
    if (currentIndex < promos.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 p-3">

      <div className="relative w-full max-w-md rounded-3xl bg-[#16131c] border border-white/10 p-3 shadow-2xl">

        {/* CLOSE / NEXT POSTER */}
        <button
          onClick={handleClosePoster}
          aria-label="Close poster"
          className="absolute -right-2 -top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[#302a39] border border-white/20 text-white text-2xl shadow-xl active:scale-90"
        >
          ×
        </button>

        {/* HEADER */}
        <div className="mb-3 pr-10">
          <h2 className="text-xl font-black text-white">
            Special for you ✨
          </h2>

          <p className="text-xs text-gray-400 mt-1">
            Discover something interesting
          </p>
        </div>

        {/* ONE LARGE POSTER AT A TIME */}
        <a
          key={currentPromo.slot}
          href={currentPromo.target_url || undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full overflow-hidden rounded-2xl bg-black border border-white/10"
        >
          <img
            src={currentPromo.image_url}
            alt="STORYVOID Promotion"
            className="block w-full h-auto max-h-[65vh] object-contain"
          />
        </a>

        {/* POSTER INDICATORS */}
        <div className="flex items-center justify-center gap-2 mt-4 mb-2">
          {promos.map((promo, index) => (
            <span
              key={promo.slot}
              className={`h-2 rounded-full transition-all ${
                index === currentIndex
                  ? 'w-6 bg-[#ff741c]'
                  : 'w-2 bg-gray-600'
              }`}
            />
          ))}
        </div>

        <p className="text-center text-[11px] text-gray-500">
          {currentIndex + 1} / {promos.length}
        </p>

      </div>
    </div>
  );
};
        
