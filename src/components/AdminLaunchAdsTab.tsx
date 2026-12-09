
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

interface Promo {
  slot: number;
  image_url: string;
  target_url: string;
  is_active: boolean;
}

const emptyPromo = (slot: number): Promo => ({
  slot,
  image_url: '',
  target_url: '',
  is_active: true,
});

export const AdminLaunchAdsTab: React.FC = () => {
  const [promos, setPromos] = useState<Promo[]>([
    emptyPromo(1),
    emptyPromo(2),
    emptyPromo(3),
  ]);
  const [files, setFiles] = useState<Record<number, File | null>>({
    1: null, 2: null, 3: null,
  });
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase
        .from('launch_promotions')
        .select('*')
        .order('slot');

      if (error) {
        alert('Could not load posters: ' + error.message);
      } else {
        setPromos([1, 2, 3].map(slot =>
          data?.find(item => item.slot === slot) || emptyPromo(slot)
        ));
      }

      setLoadingData(false);
    };

    load();
  }, []);

  const updatePromo = (slot: number, changes: Partial<Promo>) => {
    setPromos(prev => prev.map(item =>
      item.slot === slot ? { ...item, ...changes } : item
    ));
  };

  const savePromo = async (promo: Promo) => {
    if (!promo.target_url.trim()) {
      alert(`Poster ${promo.slot}: Please enter its destination link.`);
      return;
    }

    try {
      setLoading(true);

      let imageUrl = promo.image_url;

      const file = files[promo.slot];

      if (file) {
        if (!file.type.startsWith('image/')) {
          throw new Error('Please select a valid image.');
        }

        if (file.size > 8 * 1024 * 1024) {
          throw new Error('Image must be smaller than 8 MB.');
        }

        const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const path = `launch-promotions/poster-${promo.slot}-${Date.now()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from('Episode')
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        const { data } = supabase.storage
          .from('Episode')
          .getPublicUrl(path);

        imageUrl = data.publicUrl;
      }

      if (!imageUrl) {
        throw new Error('Please select a poster image.');
      }

      const { error } = await supabase
        .from('launch_promotions')
        .upsert({
          slot: promo.slot,
          image_url: imageUrl,
          target_url: promo.target_url.trim(),
          is_active: promo.is_active,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'slot' });

      if (error) throw error;

      updatePromo(promo.slot, { image_url: imageUrl });
      setFiles(prev => ({ ...prev, [promo.slot]: null }));

      alert(`Poster ${promo.slot} saved successfully!`);
    } catch (error: any) {
      alert(error.message || 'Could not save poster.');
    } finally {
      setLoading(false);
    }
  };

  const deletePromo = async (slot: number) => {
    if (!window.confirm(`Delete poster ${slot}?`)) return;

    const { error } = await supabase
      .from('launch_promotions')
      .delete()
      .eq('slot', slot);

    if (error) {
      alert(error.message);
      return;
    }

    updatePromo(slot, emptyPromo(slot));
    setFiles(prev => ({ ...prev, [slot]: null }));
    alert(`Poster ${slot} deleted.`);
  };

  if (loadingData) {
    return <p className="text-center text-gray-400 py-8">Loading posters...</p>;
  }

  return (
    <div className="space-y-4">
      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
        <h3 className="text-sm font-bold text-orange-400">
          🚀 APP LAUNCH PROMOTIONS
        </h3>
        <p className="text-[10px] text-gray-400 mt-1">
          Manage the 3 posters shown after the intro when the app opens.
        </p>
      </div>

      {promos.map(promo => (
        <div
          key={promo.slot}
          className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3"
        >
          <div className="flex justify-between items-center">
            <h4 className="text-sm font-bold text-white">
              Poster {promo.slot}
            </h4>

            <label className="flex items-center gap-2 text-xs text-gray-300">
              <input
                type="checkbox"
                checked={promo.is_active}
                onChange={e => updatePromo(promo.slot, {
                  is_active: e.target.checked,
                })}
                className="accent-orange-500"
              />
              Active
            </label>
          </div>

          {(files[promo.slot] || promo.image_url) && (
            <img
              src={files[promo.slot]
                ? URL.createObjectURL(files[promo.slot]!)
                : promo.image_url}
              alt={`Poster ${promo.slot}`}
              className="w-full max-h-44 object-contain rounded-xl bg-black"
            />
          )}

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={e => setFiles(prev => ({
              ...prev,
              [promo.slot]: e.target.files?.[0] || null,
            }))}
            className="w-full text-xs text-gray-300 file:bg-orange-500 file:text-white file:border-0 file:rounded-lg file:px-3 file:py-2"
          />

          <input
            type="url"
            placeholder="Poster destination URL (https://...)"
            value={promo.target_url}
            onChange={e => updatePromo(promo.slot, {
              target_url: e.target.value,
            })}
            className="w-full bg-[#0e0c12] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500"
          />

          <div className="flex gap-2">
            <button
              onClick={() => savePromo(promo)}
              disabled={loading}
              className="flex-1 bg-orange-500 text-white font-bold rounded-xl py-3 text-xs disabled:opacity-50"
            >
              {loading ? 'Saving...' : `Save Poster ${promo.slot}`}
            </button>

            <button
              onClick={() => deletePromo(promo.slot)}
              disabled={loading}
              className="bg-red-950 text-red-400 border border-red-900 rounded-xl px-4 text-xs font-bold"
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
        
