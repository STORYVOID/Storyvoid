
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
        console.error('Launch promotions error:', error);
      } else {
        setPromos((data || []).filter(
          item => item.image_url && item.target_url
        ));
      }

      setLoading(false);
    };

    loadPromos();

    return () => {
      active = false;
    };
  }, []);

  if (loading || promos.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-4">
      <div className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#16131c] p-4 shadow-2xl">

        <button
          onClick={onClose}
          aria-label="Close promotions"
          className="absolute -right-2 -top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#292431] text-xl text-white shadow-lg"
        >
          ×
        </button>

        <div className="mb-4 pr-8">
          <h2 className="text-lg font-black text-white">
            Special for you
          </h2>
          <p className="mt-1 text-xs text-gray-400">
            Discover something interesting
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {promos.map(promo => (
            <a
              key={promo.slot}
              href={promo.target_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden rounded-xl border border-white/10 bg-[#0e0c12] active:scale-95 transition-transform"
            >
              <img
                src={promo.image_url}
                alt={`Promotion ${promo.slot}`}
                loading="eager"
                className="aspect-[3/4] w-full object-cover"
              />
            </a>
          ))}
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-[#ff741c] py-3 text-sm font-bold text-white"
        >
          Continue to STORYVOID
        </button>

        <p className="mt-2 text-center text-[10px] text-gray-500">
          Tap any poster to explore
        </p>
      </div>
    </div>
  );
};
