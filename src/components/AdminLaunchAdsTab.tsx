
import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';

interface Promo {
  slot: number;
  image_url: string;
  target_url: string;
  is_active: boolean;
  poster_width: number;
  image_fit: 'contain' | 'cover';
}

const emptyPromo = (slot: number): Promo => ({
  slot,
  image_url: '',
  target_url: '',
  is_active: true,
  poster_width: 100,
  image_fit: 'contain',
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

  const [sourceMode, setSourceMode] = useState<Record<number, 'upload' | 'url'>>({
    1: 'upload', 2: 'upload', 3: 'upload',
  });

  const [previews, setPreviews] = useState<Record<number, string>>({});
  const [savingSlot, setSavingSlot] = useState<number | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const { data, error } = await supabase
        .from('launch_promotions')
        .select('*')
        .order('slot');

      if (!active) return;

      if (error) {
        alert('Could not load posters: ' + error.message);
      } else {
        setPromos([1, 2, 3].map(slot => {
          const item = data?.find((p: any) => p.slot === slot);

          return item
            ? {
                ...emptyPromo(slot),
                ...item,
                poster_width: Number(item.poster_width ?? 100),
                image_fit: item.image_fit === 'cover' ? 'cover' : 'contain',
              }
            : emptyPromo(slot);
        }));

        setSourceMode({
          1: 'upload',
          2: 'upload',
          3: 'upload',
        });
      }

      setLoadingData(false);
    };

    load();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const urls: string[] = [];

    const next: Record<number, string> = {};

    Object.entries(files).forEach(([slot, file]) => {
      if (file) {
        const url = URL.createObjectURL(file);
        next[Number(slot)] = url;
        urls.push(url);
      }
    });

    setPreviews(next);

    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [files]);

  const updatePromo = (slot: number, changes: Partial<Promo>) => {
    setPromos(prev =>
      prev.map(item =>
        item.slot === slot ? { ...item, ...changes } : item
      )
    );
  };

  const handleFile = (slot: number, file: File | null) => {
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert('Please select a valid image.');
        return;
      }

      if (file.size > 8 * 1024 * 1024) {
        alert('Image must be smaller than 8 MB.');
        return;
      }
    }

    setFiles(prev => ({ ...prev, [slot]: file }));
  };

  const savePromo = async (promo: Promo) => {
    try {
      setSavingSlot(promo.slot);

      let imageUrl = promo.image_url.trim();

      const file = files[promo.slot];

      if (sourceMode[promo.slot] === 'upload' && file) {
        const extension =
          file.name.split('.').pop()?.toLowerCase() || 'jpg';

        const path =
          `launch-promotions/poster-${promo.slot}-${Date.now()}.${extension}`;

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
        throw new Error('Please upload a poster or enter an image URL.');
      }

      if (sourceMode[promo.slot] === 'url' && !/^https?:\/\/.+/i.test(imageUrl)) {
        throw new Error('Please enter a valid image URL starting with https://');
      }

      const targetUrl = promo.target_url.trim();

      if (targetUrl && !/^https?:\/\/.+/i.test(targetUrl)) {
        throw new Error('Destination link must start with https:// or http://');
      }

      const { error } = await supabase
        .from('launch_promotions')
        .upsert({
          slot: promo.slot,
          image_url: imageUrl,
          target_url: targetUrl || null,
          is_active: promo.is_active,
          poster_width: promo.poster_width,
          image_fit: promo.image_fit,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'slot' });

      if (error) throw error;

      updatePromo(promo.slot, { image_url: imageUrl });
      setFiles(prev => ({ ...prev, [promo.slot]: null }));

      alert(`Poster ${promo.slot} saved successfully!`);
    } catch (error: any) {
      alert(error.message || 'Could not save poster.');
    } finally {
      setSavingSlot(null);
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
    return (
      <p className="text-center text-gray-400 py-8">
        Loading posters...
      </p>
    );
  }

  return (
    <div className="space-y-4">

      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
        <h3 className="text-sm font-bold text-orange-400">
          🚀 LAUNCH POSTER MANAGER
        </h3>
        <p className="text-xs text-gray-400 mt-2">
          Add up to 3 posters. Each poster opens one by one when the app starts.
        </p>
      </div>

      {promos.map(promo => {
        const preview = previews[promo.slot] || promo.image_url;

        return (
          <div
            key={promo.slot}
            className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-4"
          >

            {/* HEADER */}
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-white">
                🖼️ Poster {promo.slot}
              </h4>

              <label className="flex items-center gap-2 text-xs text-gray-300">
                <input
                  type="checkbox"
                  checked={promo.is_active}
                  onChange={e =>
                    updatePromo(promo.slot, {
                      is_active: e.target.checked,
                    })
                  }
                  className="accent-orange-500"
                />
                Active
              </label>
            </div>

            {/* SOURCE MODE */}
            <div>
              <p className="text-xs text-gray-400 mb-2">
                Choose poster source
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSourceMode(prev => ({
                      ...prev,
                      [promo.slot]: 'upload',
                    }))
                  }
                  className={`rounded-xl p-3 text-xs font-bold border ${
                    sourceMode[promo.slot] === 'upload'
                      ? 'bg-orange-500 border-orange-500 text-white'
                      : 'bg-[#0e0c12] border-gray-700 text-gray-400'
                  }`}
                >
                  📁 Upload Poster
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSourceMode(prev => ({
                      ...prev,
                      [promo.slot]: 'url',
                    }))
                  }
                  className={`rounded-xl p-3 text-xs font-bold border ${
                    sourceMode[promo.slot] === 'url'
                      ? 'bg-orange-500 border-orange-500 text-white'
                      : 'bg-[#0e0c12] border-gray-700 text-gray-400'
                  }`}
                >
                  🔗 Image URL
                </button>
              </div>
            </div>

            {/* DIRECT UPLOAD */}
            {sourceMode[promo.slot] === 'upload' && (
              <div className="space-y-2">
                <label className="block text-xs text-gray-400">
                  Select image from your phone
                </label>

                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e =>
                    handleFile(
                      promo.slot,
                      e.target.files?.[0] || null
                    )
                  }
                  className="w-full text-xs text-gray-300 file:bg-orange-500 file:text-white file:border-0 file:rounded-lg file:px-3 file:py-2"
                />

                {files[promo.slot] && (
                  <p className="text-[10px] text-green-400">
                    Selected: {files[promo.slot]?.name}
                  </p>
                )}
              </div>
            )}

            {/* IMAGE URL */}
            {sourceMode[promo.slot] === 'url' && (
              <div>
                <label className="text-xs text-gray-400">
                  Paste poster image URL
                </label>

                <input
                  type="url"
                  placeholder="https://example.com/poster.jpg"
                  value={promo.image_url}
                  onChange={e =>
                    updatePromo(promo.slot, {
                      image_url: e.target.value,
                    })
                  }
                  className="w-full mt-2 bg-[#0e0c12] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500"
                />
              </div>
            )}

            {/* PREVIEW */}
            <div className="bg-[#0e0c12] border border-gray-800 rounded-xl p-3">
              <p className="text-xs font-bold text-orange-400 mb-3">
                👁️ POSTER PREVIEW
              </p>

              {preview ? (
                <div className="flex justify-center overflow-hidden">
                  <img
                    src={preview}
                    alt={`Poster ${promo.slot} preview`}
                    style={{
                      width: `${promo.poster_width}%`,
                      maxWidth: '100%',
                      maxHeight: '260px',
                      objectFit: promo.image_fit,
                    }}
                    className="rounded-lg"
                  />
                </div>
              ) : (
                <div className="h-36 flex items-center justify-center text-xs text-gray-500">
                  Your poster preview will appear here
                </div>
              )}
            </div>

            {/* SIZE ADJUSTMENT */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-bold text-white">
                  Poster Size
                </label>

                <span className="text-xs text-orange-400 font-bold">
                  {promo.poster_width}%
                </span>
              </div>

              <input
                type="range"
                min="60"
                max="100"
                step="5"
                value={promo.poster_width}
                onChange={e =>
                  updatePromo(promo.slot, {
                    poster_width: Number(e.target.value),
                  })
                }
                className="w-full accent-orange-500"
              />

              <div className="flex justify-between text-[10px] text-gray-500">
                <span>Small</span>
                <span>Large</span>
              </div>
            </div>

            {/* IMAGE FIT */}
            <div>
              <label className="text-xs font-bold text-white">
                Image Display
              </label>

              <div className="grid grid-cols-2 gap-2 mt-2">
                <button
                  type="button"
                  onClick={() =>
                    updatePromo(promo.slot, {
                      image_fit: 'contain',
                    })
                  }
                  className={`rounded-xl p-2.5 text-xs font-bold border ${
                    promo.image_fit === 'contain'
                      ? 'bg-orange-500 border-orange-500 text-white'
                      : 'bg-[#0e0c12] border-gray-700 text-gray-400'
                  }`}
                >
                  Fit (Full Image)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updatePromo(promo.slot, {
                      image_fit: 'cover',
                    })
                  }
                  className={`rounded-xl p-2.5 text-xs font-bold border ${
                    promo.image_fit === 'cover'
                      ? 'bg-orange-500 border-orange-500 text-white'
                      : 'bg-[#0e0c12] border-gray-700 text-gray-400'
                  }`}
                >
                  Fill (Crop)
                </button>
              </div>
            </div>

            {/* OPTIONAL DESTINATION */}
            <div>
              <label className="text-xs font-bold text-white">
                🔗 Poster Click Link (Optional)
              </label>

              <input
                type="url"
                placeholder="Leave empty if no link is needed"
                value={promo.target_url || ''}
                onChange={e =>
                  updatePromo(promo.slot, {
                    target_url: e.target.value,
                  })
                }
                className="w-full mt-2 bg-[#0e0c12] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500"
              />

              <p className="text-[10px] text-gray-500 mt-1">
                Poster can be saved without any destination link.
              </p>
            </div>

            {/* ACTIONS */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => savePromo(promo)}
                disabled={savingSlot !== null}
                className="flex-1 bg-orange-500 text-white font-bold rounded-xl py-3 text-xs disabled:opacity-50"
              >
                {savingSlot === promo.slot
                  ? 'Saving...'
                  : `Save Poster ${promo.slot}`}
              </button>

              <button
                type="button"
                onClick={() => deletePromo(promo.slot)}
                disabled={savingSlot !== null}
                className="bg-red-950 text-red-400 border border-red-900 rounded-xl px-4 text-xs font-bold"
              >
                Delete
              </button>
            </div>

          </div>
        );
      })}
    </div>
  );
};
          
