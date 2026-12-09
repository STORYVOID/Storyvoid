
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

  const handleClosePoster = () => {
    if (currentIndex < promos.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 px-4 py-6">

      <div className="relative w-full max-w-[380px]">

        {/* CLOSE BUTTON */}
        <button
          onClick={handleClosePoster}
          aria-label="Close poster"
          className="absolute -right-2 -top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[#25212d] border border-white/20 text-white text-3xl shadow-xl active:scale-90"
        >
          ×
        </button>

        {/* POSTER IMAGE */}
        <a
          key={currentPromo.slot}
          href={currentPromo.target_url || undefined}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full overflow-hidden rounded-2xl"
        >
          <img
            src={currentPromo.image_url}
            alt="Promotion"
            className="block w-full h-auto max-h-[78vh] object-contain rounded-2xl"
          />
        </a>

      </div>
    </div>
  );
};
