import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../supabaseClient';

interface VideoSeries {
  id: string;
  title: string;
  genre: string | null;
  description: string | null;
  poster_url: string | null;
  is_published: boolean;
}

interface VideoEpisode {
  id: string;
  series_id: string;
  episode_number: number;
  title: string;
  description: string | null;
  video_url: string | null;
  storage_path: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  is_published: boolean;
}

const inputClass =
  'w-full bg-[#0f0d13] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500';

interface VideoManagementTabProps { onBack: () => void; }

export const VideoManagementTab: React.FC<VideoManagementTabProps> = ({ onBack }) => {
  const [seriesList, setSeriesList] = useState<VideoSeries[]>([]);
  const [episodes, setEpisodes] = useState<VideoEpisode[]>([]);
  const [selectedSeries, setSelectedSeries] =
    useState<VideoSeries | null>(null);

  const [seriesId, setSeriesId] = useState('');
  const [seriesTitle, setSeriesTitle] = useState('');
  const [genre, setGenre] = useState('Action');
  const [description, setDescription] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [editingSeriesId, setEditingSeriesId] = useState('');

  const [episodeId, setEpisodeId] = useState('');
  const [episodeNumber, setEpisodeNumber] = useState('1');
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [episodeDescription, setEpisodeDescription] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailMode, setThumbnailMode] = useState<'series' | 'custom'>('series');
  const [duration, setDuration] = useState('0');
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [featuredSeriesId, setFeaturedSeriesId] = useState('');
  const [featuredEnabled, setFeaturedEnabled] = useState(true);
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMediaUrl, setPromoMediaUrl] = useState('');
  const [promoMediaFile, setPromoMediaFile] = useState<File | null>(null);
  const promoMediaInputRef = useRef<HTMLInputElement>(null);
  const [promoLink, setPromoLink] = useState('');
  const [promoEnabled, setPromoEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [workflowMode, setWorkflowMode] = useState<'new' | 'upload' | 'manage'>('manage');
  const [showEpisodeForm, setShowEpisodeForm] = useState(false);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const posterInputRef = useRef<HTMLInputElement>(null);
  const thumbnailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  const notify = (text: string) => {
    setMessage(text);
    setTimeout(() => setMessage(''), 4000);
  };

  const loadData = async () => {
    setLoading(true);

    try {
      const [seriesResult, settingsResult] = await Promise.all([
        supabase
          .from('video_series')
          .select('*')
          .order('created_at', { ascending: false }),
        supabase
          .from('video_settings')
          .select('is_enabled, featured_series_id, featured_enabled, promo_title, promo_media_url, promo_link, promo_enabled')
          .eq('id', 1)
          .single()
      ]);

      if (seriesResult.error) throw seriesResult.error;
      if (settingsResult.error) throw settingsResult.error;

      setSeriesList(seriesResult.data || []);
      setIsVideoEnabled(settingsResult.data.is_enabled);
      setFeaturedSeriesId(settingsResult.data.featured_series_id || '');
      setFeaturedEnabled(settingsResult.data.featured_enabled !== false);
      setPromoTitle(settingsResult.data.promo_title || '');
      setPromoMediaUrl(settingsResult.data.promo_media_url || '');
      setPromoLink(settingsResult.data.promo_link || '');
      setPromoEnabled(settingsResult.data.promo_enabled === true);
    } catch (err: any) {
      notify(err.message || 'Data load nahi hua.');
    } finally {
      setLoading(false);
    }
  };

  const loadEpisodes = async (id: string) => {
    setSeriesId(id);

    const series = seriesList.find(item => item.id === id);
    if (series) setSelectedSeries(series);

    setEpisodeId('');
    resetEpisodeForm();

    const { data, error } = await supabase
      .from('video_episodes')
      .select('*')
      .eq('series_id', id)
      .order('episode_number', { ascending: true });

    if (error) {
      notify(error.message);
      return;
    }

    setEpisodes(data || []);
    setShowEpisodeForm(workflowMode === 'upload');

    const nextNumber = (data || []).reduce(
      (max, item) => Math.max(max, item.episode_number),
      0
    ) + 1;

    setEpisodeNumber(String(nextNumber));
  };

  const resetSeriesForm = () => {
    setEditingSeriesId('');
    setSeriesTitle('');
    setGenre('Action');
    setDescription('');
    setPosterUrl('');
    setPosterFile(null);
    if (posterInputRef.current) posterInputRef.current.value = '';
  };

  const resetEpisodeForm = () => {
    setShowEpisodeForm(false);
    setEpisodeId('');
    setEpisodeTitle('');
    setEpisodeDescription('');
    setVideoUrl('');
    setThumbnailUrl('');
    setThumbnailFile(null);
    setThumbnailMode('series');
    setDuration('0');
    setVideoFile(null);

    if (videoInputRef.current) videoInputRef.current.value = '';
    if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
  };

  const uploadImage = async (file: File, folder: string) => {
    if (!file.type.startsWith('image/')) {
      throw new Error('JPG, PNG ya WEBP image select karo.');
    }

    const path = `video-images/${folder}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`;

    const { error } = await supabase.storage
      .from('Episode')
      .upload(path, file, {
        contentType: file.type,
        upsert: false
      });

    if (error) throw error;

    const { data } = supabase.storage
      .from('Episode')
      .getPublicUrl(path);

    if (!data.publicUrl) {
      throw new Error('Image URL generate nahi hua.');
    }

    return data.publicUrl;
  };

  const saveSeries = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!seriesTitle.trim()) {
      notify('Series title zaroori hai.');
      return;
    }

    setSaving(true);

    try {
      let finalPosterUrl = posterUrl.trim() || null;

      if (posterFile) {
        finalPosterUrl = await uploadImage(
          posterFile,
          'series-posters'
        );
      }

      const values = {
        title: seriesTitle.trim(),
        genre,
        description: description.trim(),
        poster_url: finalPosterUrl
      };

      if (editingSeriesId) {
        const { error } = await supabase
          .from('video_series')
          .update(values)
          .eq('id', editingSeriesId);

        if (error) throw error;
        notify('Video series updated!');
      } else {
        const { error } = await supabase
          .from('video_series')
          .insert([values]);

        if (error) throw error;
        notify('New video series created!');
      }

      resetSeriesForm();
      await loadData();
    } catch (err: any) {
      notify(err.message || 'Series save nahi hui.');
    } finally {
      setSaving(false);
    }
  };
    const editSeries = (series: VideoSeries) => {
    setEditingSeriesId(series.id);
    setSeriesTitle(series.title);
    setGenre(series.genre || 'Action');
    setDescription(series.description || '');
    setPosterUrl(series.poster_url || '');
    setPosterFile(null);

    if (posterInputRef.current) {
      posterInputRef.current.value = '';
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteSeries = async (series: VideoSeries) => {
    if (!window.confirm(
      `Delete "${series.title}" and all its episodes?`
    )) return;

    setSaving(true);

    try {
      const { data: episodeRows, error: fetchError } = await supabase
        .from('video_episodes')
        .select('id, storage_path')
        .eq('series_id', series.id);

      if (fetchError) throw fetchError;

      const paths = (episodeRows || [])
        .map(item => item.storage_path)
        .filter((path): path is string => Boolean(path));

      if (paths.length > 0) {
        const { error: storageError } = await supabase.storage
          .from('storyvoid-videos')
          .remove(paths);

        if (storageError) throw storageError;
      }

      const { error: episodeError } = await supabase
        .from('video_episodes')
        .delete()
        .eq('series_id', series.id);

      if (episodeError) throw episodeError;

      const { error: seriesError } = await supabase
        .from('video_series')
        .delete()
        .eq('id', series.id);

      if (seriesError) throw seriesError;

      if (selectedSeries?.id === series.id) {
        setSelectedSeries(null);
        setSeriesId('');
        setEpisodes([]);
      }

      notify('Series and its episodes deleted.');
      await loadData();
    } catch (err: any) {
      notify(err.message || 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const saveEpisode = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!seriesId) {
      notify('Pehle video series select karo.');
      return;
    }

    if (!episodeTitle.trim()) {
      notify('Episode title zaroori hai.');
      return;
    }

    if (!episodeId && !videoFile && !videoUrl.trim()) {
      notify('MP4 file upload karo ya video URL paste karo.');
      return;
    }

    if (videoFile && videoFile.type !== 'video/mp4') {
      notify('Sirf MP4 video file supported hai.');
      return;
    }

    const number = Number(episodeNumber);
    const seconds = Number(duration);

    if (!Number.isInteger(number) || number < 1) {
      notify('Valid episode number enter karo.');
      return;
    }

    if (!Number.isFinite(seconds) || seconds < 0) {
      notify('Valid duration enter karo.');
      return;
    }

    setSaving(true);

    let uploadedPath = '';

    try {
      let finalVideoUrl = videoUrl.trim() || null;
      let finalStoragePath: string | null = null;

      let finalThumbnailUrl =
        thumbnailMode === 'series'
          ? null
          : (thumbnailUrl.trim() || null);

      if (thumbnailMode === 'custom' && thumbnailFile) {
        finalThumbnailUrl = await uploadImage(
          thumbnailFile,
          'episode-thumbnails'
        );
      }

      if (thumbnailMode === 'custom' && !finalThumbnailUrl) {
        throw new Error('Custom thumbnail select ya upload karo.');
      }

      if (videoFile) {
        const safeName = videoFile.name
          .replace(/[^a-zA-Z0-9.-]/g, '-');

        const path =
          `${seriesId}/${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from('storyvoid-videos')
          .upload(path, videoFile, {
            contentType: 'video/mp4',
            upsert: false
          });

        if (uploadError) throw uploadError;

        uploadedPath = path;
        finalStoragePath = path;
        finalVideoUrl = null;
      } else if (episodeId) {
        const existing = episodes.find(
          item => item.id === episodeId
        );

        if (existing?.storage_path && !videoUrl.trim()) {
          finalStoragePath = existing.storage_path;
          finalVideoUrl = null;
        }
      }

      const values = {
        series_id: seriesId,
        episode_number: number,
        title: episodeTitle.trim(),
        description: episodeDescription.trim(),
        video_url: finalVideoUrl,
        storage_path: finalStoragePath,
        thumbnail_url: finalThumbnailUrl,
        duration_seconds: seconds
      };

      if (episodeId) {
        const { error } = await supabase
          .from('video_episodes')
          .update(values)
          .eq('id', episodeId);

        if (error) throw error;

        const oldEpisode = episodes.find(
          item => item.id === episodeId
        );

        if (
          oldEpisode?.storage_path &&
          oldEpisode.storage_path !== finalStoragePath
        ) {
          await supabase.storage
            .from('storyvoid-videos')
            .remove([oldEpisode.storage_path]);
        }

        notify('Episode updated!');
      } else {
        const { error } = await supabase
          .from('video_episodes')
          .insert([values]);

        if (error) throw error;
        notify('New episode added!');
      }

      resetEpisodeForm();
      await loadEpisodes(seriesId);

    } catch (err: any) {
      if (uploadedPath) {
        await supabase.storage
          .from('storyvoid-videos')
          .remove([uploadedPath]);
      }

      notify(err.message || 'Episode save failed.');
    } finally {
      setSaving(false);
    }
  };
    const editEpisode = (episode: VideoEpisode) => {
    setEpisodeId(episode.id);
    setShowEpisodeForm(true);
    setEpisodeNumber(String(episode.episode_number));
    setEpisodeTitle(episode.title);
    setEpisodeDescription(episode.description || '');
    setVideoUrl(episode.video_url || '');
    setThumbnailUrl(episode.thumbnail_url || '');

    setThumbnailMode(
      episode.thumbnail_url ? 'custom' : 'series'
    );

    setThumbnailFile(null);

    if (thumbnailInputRef.current) {
      thumbnailInputRef.current.value = '';
    }

    setDuration(String(episode.duration_seconds || 0));
    setVideoFile(null);

    if (videoInputRef.current) {
      videoInputRef.current.value = '';
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteEpisode = async (episode: VideoEpisode) => {
    if (!window.confirm(`Delete Episode ${episode.episode_number}?`)) {
      return;
    }

    setSaving(true);

    try {
      if (episode.storage_path) {
        const { error: storageError } = await supabase.storage
          .from('storyvoid-videos')
          .remove([episode.storage_path]);

        if (storageError) throw storageError;
      }

      const { error } = await supabase
        .from('video_episodes')
        .delete()
        .eq('id', episode.id);

      if (error) throw error;

      notify('Episode deleted.');
      await loadEpisodes(seriesId);
    } catch (err: any) {
      notify(err.message || 'Episode delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const toggleEpisodePublish = async (episode: VideoEpisode) => {
    const { error } = await supabase
      .from('video_episodes')
      .update({ is_published: !episode.is_published })
      .eq('id', episode.id);

    if (error) {
      notify(error.message);
      return;
    }

    await loadEpisodes(seriesId);
    notify('Episode publish status changed.');
  };

  const toggleSeriesPublish = async (series: VideoSeries) => {
    const { error } = await supabase
      .from('video_series')
      .update({ is_published: !series.is_published })
      .eq('id', series.id);

    if (error) {
      notify(error.message);
      return;
    }

    await loadData();
    notify('Series publish status changed.');
  };

  const saveVideoHomeSettings = async () => {
    setSaving(true);
    try {
      let finalPromoMediaUrl = promoMediaUrl.trim();
      if (promoMediaFile) {
        const safeName = promoMediaFile.name.replace(/[^a-zA-Z0-9.-]/g, '-');
        const storagePath = 'video-promos/' + Date.now() + '-' + safeName;
        const isImage = promoMediaFile.type.startsWith('image/');
        const bucket = isImage ? 'Episode' : 'storyvoid-videos';
        if (!isImage && !promoMediaFile.type.startsWith('video/')) throw new Error('Image ya video file select karo.');
        const { error: uploadError } = await supabase.storage.from(bucket).upload(storagePath, promoMediaFile, { contentType: promoMediaFile.type, upsert: false });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
        finalPromoMediaUrl = data.publicUrl;
      }
      if (promoEnabled && !finalPromoMediaUrl) throw new Error('Promo ad ke liye image/video upload karo ya URL paste karo.');
      const { error } = await supabase.from('video_settings').update({
        featured_series_id: featuredSeriesId || null,
        featured_enabled: featuredEnabled,
        promo_title: promoTitle.trim(),
        promo_media_url: finalPromoMediaUrl,
        promo_link: promoLink.trim(),
        promo_enabled: promoEnabled,
        updated_at: new Date().toISOString()
      }).eq('id', 1);
      if (error) throw error;
      notify('Featured video and promo settings saved!');
    } catch (err: any) {
      notify(err.message || 'Video home settings save nahi hui.');
    } finally {
      setSaving(false);
    }
  };

  const toggleVideoSystem = async () => {
    const nextValue = !isVideoEnabled;

    const { error } = await supabase
      .from('video_settings')
      .update({
        is_enabled: nextValue,
        updated_at: new Date().toISOString()
      })
      .eq('id', 1);

    if (error) {
      notify(error.message);
      return;
    }

    setIsVideoEnabled(nextValue);
    notify(nextValue ? 'Video system enabled.' : 'Video system disabled.');
  };

  const handleAdminBack = () => {
    if (selectedSeries) {
      setSelectedSeries(null);
      setSeriesId('');
      setEpisodes([]);
      resetEpisodeForm();
      return;
    }
    if (editingSeriesId) {
      resetSeriesForm();
      setWorkflowMode('manage');
      return;
    }
    if (workflowMode !== 'manage') {
      setWorkflowMode('manage');
      resetSeriesForm();
      resetEpisodeForm();
      return;
    }
    onBack();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-400">Video workspace</p>
          <h3 className="mt-1 text-lg font-bold text-white">{selectedSeries ? selectedSeries.title : editingSeriesId ? 'Edit video series' : workflowMode === 'new' ? 'Create video series' : workflowMode === 'upload' ? 'Upload episode' : 'Video management'}</h3>
        </div>
        <button type="button" onClick={handleAdminBack} className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-gray-300 hover:border-orange-400/40">← Back</button>
      </div>

      {message && (
        <div className="bg-[#2a1c12] border border-orange-500/40 rounded-xl p-3 text-xs text-orange-300">
          {message}
        </div>
      )}

      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-black text-orange-400">🎬 VIDEO SYSTEM</h3>
            <p className="text-[10px] text-gray-400 mt-1">
              {isVideoEnabled ? 'Video system is ON' : 'Video system is OFF'}
            </p>
          </div>
          <button type="button" onClick={toggleVideoSystem}
            className={`px-4 py-2 rounded-xl text-xs font-bold ${isVideoEnabled ? 'bg-green-700 text-white' : 'bg-red-700 text-white'}`}>
            {isVideoEnabled ? '🟢 ON' : '🔴 OFF'}
          </button>
        </div>
      </div>

      <div className="bg-[#16131c] p-4 rounded-2xl border border-orange-500/30 space-y-3">
        <div>
          <h3 className="text-sm font-black text-orange-400">⭐ FEATURED VIDEO & PROMO AD</h3>
          <p className="text-[10px] text-gray-400 mt-1">Choose which published series appears in the Video home banner.</p>
        </div>
        <label className="flex items-center justify-between text-xs text-gray-300">Featured Video
          <input type="checkbox" checked={featuredEnabled} onChange={e => setFeaturedEnabled(e.target.checked)} className="accent-orange-500" />
        </label>
        <select value={featuredSeriesId} onChange={e => setFeaturedSeriesId(e.target.value)} className={inputClass}>
          <option value="">Choose featured video series</option>
          {seriesList.filter(series => series.is_published).map(series => <option key={series.id} value={series.id}>{series.title}</option>)}
        </select>
        <div className="border-t border-gray-800 pt-3 space-y-2">
          <h4 className="text-xs font-bold text-orange-300">📢 VIDEO PROMO AD</h4>
          <label className="flex items-center justify-between text-xs text-gray-300">Show promo ad
            <input type="checkbox" checked={promoEnabled} onChange={e => setPromoEnabled(e.target.checked)} className="accent-orange-500" />
          </label>
          <input value={promoTitle} onChange={e => setPromoTitle(e.target.value)} placeholder="Ad title" className={inputClass} />
          <input value={promoMediaUrl} onChange={e => { setPromoMediaUrl(e.target.value); setPromoMediaFile(null); }} placeholder="Image or video URL (optional)" className={inputClass} />
          <div className="rounded-xl border border-dashed border-purple-500/40 p-3 space-y-2">
            <label className="block text-[10px] font-bold text-gray-300">OR DIRECT UPLOAD IMAGE / VIDEO</label>
            <input ref={promoMediaInputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={e => { const file = e.target.files?.[0] || null; setPromoMediaFile(file); if (file) setPromoMediaUrl(""); }} className="w-full text-xs text-gray-300 file:mr-2 file:rounded-lg file:border-0 file:bg-purple-600 file:px-3 file:py-2 file:text-white" />
            {promoMediaFile && <p className="text-[10px] text-purple-300">Selected: {promoMediaFile.name}</p>}
            <p className="text-[10px] text-gray-500">JPG, PNG, WEBP, MP4 aur WebM supported.</p>
          </div>
          <input value={promoLink} onChange={e => setPromoLink(e.target.value)} placeholder="Ad click link (optional)" className={inputClass} />
        </div>
        <button type="button" onClick={saveVideoHomeSettings} disabled={saving} className="w-full rounded-xl bg-orange-500 py-3 text-xs font-bold text-white disabled:opacity-50">
          {saving ? 'Saving...' : 'Save Featured & Ad Settings'}
        </button>
      </div>

      <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800">
        <h3 className="text-sm font-black text-orange-400">🎬 VIDEO MANAGEMENT</h3>
        <p className="text-[10px] text-gray-400 mt-1">Video series and episodes</p>
      </div>

      {workflowMode === 'manage' && !editingSeriesId && !selectedSeries && (
      <div className="grid grid-cols-1 gap-2">
        {([
          { id: 'new', icon: '＋', label: 'New Video Series', hint: 'Create a series and add its details' },
          { id: 'upload', icon: '↥', label: 'Upload Episode', hint: 'Choose a series and upload its next episode' },
          { id: 'manage', icon: '✎', label: 'Manage Videos', hint: 'Edit series and manage episodes' }
        ] as const).map(item => (
          <button key={item.id} type="button"
            onClick={() => {
              setWorkflowMode(item.id);
              setSelectedSeries(null);
              setSeriesId('');
              setEpisodes([]);
              setShowEpisodeForm(false);
              resetSeriesForm();
              resetEpisodeForm();
            }}
            className="min-h-[68px] rounded-xl border border-white/8 bg-[#19161f] px-4 py-3 flex items-center gap-3 text-left transition-all hover:border-orange-500/50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-xl text-orange-400">{item.icon}</span>
            <span className="min-w-0 flex-1"><span className="block text-xs font-bold text-white">{item.label}</span><span className="mt-1 block text-[10px] font-normal text-gray-500">{item.hint}</span></span>
            <span className="text-gray-600">›</span>
          </button>
        ))}
      </div>
      )}

      {(workflowMode === 'new' || (workflowMode === 'manage' && editingSeriesId !== '')) && (
        <form
          onSubmit={saveSeries}
          className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3"
        >
          <h3 className="text-xs font-bold text-orange-400">
            {editingSeriesId ? '✏️ EDIT VIDEO SERIES' : '➕ CREATE VIDEO SERIES'}
          </h3>
  
          <input
            value={seriesTitle}
            onChange={e => setSeriesTitle(e.target.value)}
            placeholder="Series title"
            className={inputClass}
            required
          />
  
          <select
            value={genre}
            onChange={e => setGenre(e.target.value)}
            className={inputClass}
          >
            {[
              'Action', 'Fantasy', 'Romance', 'Thriller',
              'Horror', 'Mystery', 'Drama', 'Comedy',
              'Sci-Fi', 'Crime'
            ].map(item => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
  
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            placeholder="Series description"
            className={inputClass}
            rows={3}
          />
  
          <div className="border border-dashed border-orange-500/50 rounded-xl p-3 space-y-2">
            <label className="text-[10px] text-gray-400 block">
              Series Poster — URL ya direct upload
            </label>

            <input
              type="url"
              value={posterUrl}
              onChange={e => {
                setPosterUrl(e.target.value);
                if (e.target.value) setPosterFile(null);
              }}
              placeholder="Paste poster image URL (https://...)"
              className={inputClass}
            />
            <p className="text-center text-[10px] text-gray-500">— OR DIRECT UPLOAD —</p>
  
            <input
              ref={posterInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e => setPosterFile(e.target.files?.[0] || null)}
              className="w-full text-xs text-gray-300 file:bg-orange-500 file:text-white file:border-0 file:rounded-lg file:px-3 file:py-2"
            />
  
            {posterFile && (
              <p className="text-[10px] text-orange-400">
                Selected: {posterFile.name}
              </p>
            )}
  
            {posterUrl && !posterFile && (
              <img
                src={posterUrl}
                alt="Current series poster"
                className="w-20 h-24 rounded-lg object-cover"
              />
            )}
  
            <p className="text-[10px] text-gray-500">
              JPG, PNG, WEBP supported. New upload replaces the poster.
            </p>
          </div>
  
          <div className="flex gap-2">
            <button
              disabled={saving}
              className="flex-1 bg-orange-500 text-white rounded-xl py-3 text-xs font-bold disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingSeriesId ? 'Update Series' : 'Create Series'}
            </button>
  
            {editingSeriesId && (
              <button
                type="button"
                onClick={resetSeriesForm}
                className="px-4 bg-gray-700 text-white rounded-xl text-xs"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        
      )}

      {workflowMode === 'manage' && !selectedSeries && !editingSeriesId && (
        <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-orange-400">⚙️ MANAGE VIDEOS & EPISODES</h3>
              <p className="text-[10px] text-gray-400 mt-1">Edit series or manage episodes</p>
            </div>
            <button type="button" onClick={loadData} className="text-[10px] bg-orange-500/20 text-orange-400 px-3 py-2 rounded-lg">🔄 Refresh</button>
          </div>
          {loading ? <p className="text-xs text-gray-400">Loading...</p> : seriesList.length === 0 ? (
            <p className="text-xs text-gray-400">No video series created yet.</p>
          ) : seriesList.map(series => (
              <div key={series.id} className="bg-[#0f0d13] border border-gray-800 rounded-xl p-3 flex items-center gap-3">
                {series.poster_url && <img src={series.poster_url} alt={series.title} className="w-14 h-16 object-cover rounded-lg" />}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-white truncate">{series.title}</p>
                  <p className="text-[10px] text-orange-400">{series.genre || 'Video'} · {series.is_published ? 'Published' : 'Draft'}</p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  <button type="button" onClick={() => editSeries(series)} className="bg-orange-500/20 text-orange-400 rounded-lg px-3 py-2 text-[10px] font-bold">Edit</button>
                  <button type="button" onClick={() => loadEpisodes(series.id)} className="bg-slate-700 text-white rounded-lg px-3 py-2 text-[10px] font-bold">Episodes</button>
                  <button type="button" disabled={saving} onClick={() => toggleSeriesPublish(series)} className="bg-blue-800/80 text-white rounded-lg px-3 py-2 text-[10px] font-bold disabled:opacity-50">{series.is_published ? 'Unpublish' : 'Publish'}</button>
                  <button type="button" disabled={saving} onClick={() => deleteSeries(series)} className="bg-red-900/80 text-white rounded-lg px-3 py-2 text-[10px] font-bold disabled:opacity-50">Delete</button>
                </div>
              </div>
          ))}
        </div>
      )}


      {workflowMode === 'upload' && !selectedSeries && (
        <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
          <h3 className="text-xs font-bold text-orange-400">🎬 SELECT VIDEO SERIES</h3>
          <p className="text-[10px] text-gray-400">Choose a series to upload its next episode.</p>
          {loading ? <p className="text-xs text-gray-400">Loading...</p> : seriesList.map(series => (
            <div key={series.id} className="bg-[#0f0d13] border border-gray-800 rounded-xl p-3 flex items-center gap-3">
              {series.poster_url && <img src={series.poster_url} alt={series.title} className="w-12 h-16 object-cover rounded-lg" />}
              <div className="flex-1 min-w-0"><p className="text-xs font-bold text-white truncate">{series.title}</p><p className="text-[10px] text-gray-400">{series.genre || 'Video'}</p></div>
              <button type="button" onClick={() => loadEpisodes(series.id)} className="bg-orange-500 text-white rounded-lg px-3 py-2 text-[10px] font-bold">Select</button>
            </div>
          ))}
          {!loading && seriesList.length === 0 && <p className="text-xs text-gray-400">Pehle New Video mein series create karo.</p>}
        </div>
      )}
      {selectedSeries && (workflowMode === 'upload' || workflowMode === 'manage') && (
        <>
          <div className="flex items-center justify-between bg-[#16131c] p-3 rounded-xl border border-gray-800">
            <div><p className="text-xs font-bold text-white">{selectedSeries.title}</p><p className="text-[10px] text-gray-400">{workflowMode === 'upload' ? 'Upload next episode' : 'Manage episodes'}</p></div>
            <button type="button" onClick={() => { setSelectedSeries(null); setSeriesId(''); setEpisodes([]); resetEpisodeForm(); }} className="text-xs text-orange-400 font-bold">Change series</button>
          </div>
          {(workflowMode === 'upload' || showEpisodeForm || episodeId !== '') && (
          <form
            onSubmit={saveEpisode}
            className="bg-[#16131c] p-4 rounded-2xl border border-orange-500/40 space-y-3"
          >
            <h3 className="text-xs font-bold text-orange-400">
              🎥 {episodeId ? 'EDIT EPISODE' : 'ADD EPISODE'}
            </h3>

            <p className="text-[10px] text-gray-400">
              Series: {selectedSeries.title}
            </p>

            <input
              type="number"
              min="1"
              value={episodeNumber}
              onChange={e => setEpisodeNumber(e.target.value)}
              placeholder="Episode number"
              className={inputClass}
              required
            />

            <input
              value={episodeTitle}
              onChange={e => setEpisodeTitle(e.target.value)}
              placeholder="Episode title"
              className={inputClass}
              required
            />

            <textarea
              value={episodeDescription}
              onChange={e => setEpisodeDescription(e.target.value)}
              placeholder="Episode description"
              className={inputClass}
              rows={2}
            />

            {/* EPISODE THUMBNAIL OPTIONS */}
            <div className="border border-gray-800 rounded-xl p-3 space-y-3">
              <label className="text-[10px] text-gray-300 block font-bold">
                EPISODE THUMBNAIL
              </label>

              <label className="flex items-center gap-2 text-xs text-white">
                <input
                  type="radio"
                  checked={thumbnailMode === 'series'}
                  onChange={() => {
                    setThumbnailMode('series');
                    setThumbnailFile(null);
                  }}
                />
                Use series poster automatically
              </label>

              <label className="flex items-center gap-2 text-xs text-white">
                <input
                  type="radio"
                  checked={thumbnailMode === 'custom'}
                  onChange={() => setThumbnailMode('custom')}
                />
                Upload a different thumbnail
              </label>

              {thumbnailMode === 'custom' && (
                <>
                  <input
                    ref={thumbnailInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={e =>
                      setThumbnailFile(e.target.files?.[0] || null)
                    }
                    className="w-full text-xs text-gray-300 file:bg-orange-500 file:text-white file:border-0 file:rounded-lg file:px-3 file:py-2"
                  />

                  <input
                    value={thumbnailUrl}
                    onChange={e => setThumbnailUrl(e.target.value)}
                    placeholder="Or paste custom thumbnail URL"
                    className={inputClass}
                  />

                  {thumbnailFile && (
                    <p className="text-[10px] text-orange-400">
                      Selected: {thumbnailFile.name}
                    </p>
                  )}

                  {!thumbnailFile && thumbnailUrl && (
                    <img
                      src={thumbnailUrl}
                      alt="Episode thumbnail preview"
                      className="w-24 h-16 rounded-lg object-cover"
                    />
                  )}
                </>
              )}
            </div>

            <div className="border border-dashed border-orange-500/50 rounded-xl p-3">
              <label className="text-[10px] text-gray-400 block mb-2">
                Upload MP4 video (optional if URL is used)
              </label>

              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,.mp4"
                onChange={e => {
                  setVideoFile(e.target.files?.[0] || null);
                  if (e.target.files?.[0]) setVideoUrl('');
                }}
                className="w-full text-xs text-gray-300"
              />

              {videoFile && (
                <p className="text-[10px] text-orange-400 mt-2 break-all">
                  {videoFile.name} · {(videoFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              )}
            </div>
                        <div className="text-center text-[10px] text-gray-500">
              — OR PASTE VIDEO URL —
            </div>

            <input
              value={videoUrl}
              onChange={e => {
                setVideoUrl(e.target.value);
                if (e.target.value) {
                  setVideoFile(null);
                  if (videoInputRef.current) {
                    videoInputRef.current.value = '';
                  }
                }
              }}
              placeholder="https://example.com/video.mp4"
              className={inputClass}
            />

            <input
              type="number"
              min="0"
              value={duration}
              onChange={e => setDuration(e.target.value)}
              placeholder="Duration in seconds"
              className={inputClass}
            />

            <div className="flex gap-2">
              <button
                disabled={saving}
                className="flex-1 bg-orange-500 text-white rounded-xl py-3 text-xs font-bold disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : episodeId
                    ? 'Update Episode'
                    : 'Add Episode'}
              </button>

              {episodeId && (
                <button
                  type="button"
                  onClick={resetEpisodeForm}
                  className="px-4 bg-gray-700 text-white rounded-xl text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
          )}

          {workflowMode === 'manage' && !showEpisodeForm && (
          <div className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-orange-400">EPISODES ({episodes.length})</h3>
              <button type="button" onClick={() => { resetEpisodeForm(); setShowEpisodeForm(true); }} className="bg-orange-500 text-white rounded-lg px-3 py-2 text-[10px] font-bold">+ Add Episode</button>
            </div>

            {episodes.map(episode => (
              <div
                key={episode.id}
                className="bg-[#0f0d13] border border-gray-800 rounded-xl p-3 space-y-2"
              >
                <p className="text-xs text-white font-bold">
                  Episode {episode.episode_number}: {episode.title}
                </p>

                <p className="text-[10px] text-gray-400">
                  {episode.is_published
                    ? '🟢 Published'
                    : '🟡 Unpublished'}
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => editEpisode(episode)}
                    className="bg-gray-700 text-white rounded-lg px-3 py-2 text-[10px]"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleEpisodePublish(episode)}
                    className="bg-blue-800 text-white rounded-lg px-3 py-2 text-[10px]"
                  >
                    {episode.is_published ? 'Unpublish' : 'Publish'}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => deleteEpisode(episode)}
                    className="bg-red-900 text-white rounded-lg px-3 py-2 text-[10px]"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
          )}
        </>
      )}
    </div>
  );
};
