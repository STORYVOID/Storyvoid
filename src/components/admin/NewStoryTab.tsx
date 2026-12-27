
import React, { useState, useRef } from 'react';
import { supabase } from '../../supabaseClient';

interface NewStoryTabProps {
  fetchStories: () => void;
  setSuccessMessage: (msg: string) => void;
}

export const NewStoryTab: React.FC<NewStoryTabProps> = ({
  fetchStories,
  setSuccessMessage
}) => {
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [description, setDescription] = useState('');
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [posterUrl, setPosterUrl] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const posterInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const genresList = [
    'Fantasy', 'Romance', 'Crime', 'Thriller',
    'Horror', 'Mystery', 'Action', 'Drama',
    'Sci-Fi', 'Comedy'
  ];

  const handleCreateStory = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || (!posterFile && !posterUrl.trim()) || !audioFile) {
      alert('Bhai, Story Title, Poster URL ya image upload aur Episode 1 MP3 zaroori hai!');
      return;
    }

    if (posterFile && !posterFile.type.startsWith('image/')) {
      alert('Sirf JPG, PNG ya WEBP image select karo!');
      return;
    }

    if (!audioFile.name.toLowerCase().endsWith('.mp3')) {
      alert('Sirf MP3 audio file upload kar sakte ho!');
      return;
    }

    let uploadedPosterPath: string | null = null;
    let uploadedAudioPath: string | null = null;

    try {
      setLoading(true);

      const safeTitle = title.trim()
        .normalize('NFKD')
        .replace(/[^\w-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

      if (!safeTitle) {
        throw new Error('Please enter a valid story title.');
      }

      const timestamp = Date.now();

      let generatedPosterUrl = posterUrl.trim();

      if (posterFile) {
        const posterExtension = posterFile.name.split('.').pop()?.toLowerCase() || 'jpg';
        const posterFileName = `${safeTitle}-${timestamp}.${posterExtension}`;
        const posterPath = `posters/${posterFileName}`;
        const { error: posterUploadError } = await supabase.storage
          .from('Episode')
          .upload(posterPath, posterFile, {
            contentType: posterFile.type,
            upsert: false
          });
        if (posterUploadError) throw posterUploadError;
        uploadedPosterPath = posterPath;
        const { data: posterUrlData } = supabase.storage
          .from('Episode')
          .getPublicUrl(posterPath);
        generatedPosterUrl = posterUrlData.publicUrl;
      }

      if (!generatedPosterUrl) throw new Error('Poster URL valid nahi hai!');

      // Real Episode 1 MP3 file path
      const audioPath =
        `${safeTitle}/Episode-1-Pilot-${timestamp}.mp3`;

      // Upload actual MP3 to Supabase
      const { error: audioUploadError } = await supabase.storage
        .from('Episode')
        .upload(audioPath, audioFile, {
          contentType: 'audio/mpeg',
          upsert: false
        });

      if (audioUploadError) {
        throw audioUploadError;
      }

      uploadedAudioPath = audioPath;

      const { data: audioUrlData } = supabase.storage
        .from('Episode')
        .getPublicUrl(audioPath);

      const generatedAudioUrl = audioUrlData.publicUrl;

      if (!generatedAudioUrl) {
        throw new Error('Audio URL generate nahi hua!');
      }

      // Save story with actual Episode 1 audio
      const { error: databaseError } = await supabase
        .from('stories')
        .insert([
          {
            title: title.trim(),
            episode_title: 'Episode 1: Pilot',
            coin_price: 0,
            audio_url: generatedAudioUrl,
            genre: genre,
            description: description.trim(),
            poster_url: generatedPosterUrl
          }
        ]);

      if (databaseError) {
        throw databaseError;
      }

      setSuccessMessage(
        '✨ New Story, Poster & Real Episode 1 MP3 successfully published!'
      );

      setTitle('');
      setGenre('Fantasy');
      setDescription('');
      setPosterFile(null);
      setPosterUrl('');
      setAudioFile(null);

      if (posterInputRef.current) {
        posterInputRef.current.value = '';
      }

      if (audioInputRef.current) {
        audioInputRef.current.value = '';
      }

      fetchStories();

      setTimeout(() => setSuccessMessage(''), 4000);

    } catch (err: any) {
      console.error('Error creating story:', err);

      // Remove uploaded files if story creation fails
      const filesToRemove = [
        uploadedPosterPath,
        uploadedAudioPath
      ].filter((path): path is string => Boolean(path));

      if (filesToRemove.length > 0) {
        const { error: cleanupError } = await supabase.storage
          .from('Episode')
          .remove(filesToRemove);

        if (cleanupError) {
          console.error('Storage cleanup error:', cleanupError);
        }
      }

      alert(
        `❌ Error: ${err.message || 'Unknown error'}`
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      onSubmit={handleCreateStory}
      className="bg-[#16131c] p-4 rounded-2xl border border-gray-800 space-y-4 shadow-lg"
    >
      <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wide">
        ➕ Create New Story Series
      </h3>

      <div>
        <label className="text-[10px] text-gray-400 block mb-1">
          Series Title
        </label>

        <input
          type="text"
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="e.g. Another World"
          className="w-full bg-[#0f0d13] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500"
          required
        />
      </div>

      <div>
        <label className="text-[10px] text-gray-400 block mb-1">
          Genre
        </label>

        <select
          value={genre}
          onChange={e => setGenre(e.target.value)}
          className="w-full bg-[#0f0d13] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500"
        >
          {genresList.map((g, idx) => (
            <option key={idx} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="text-[10px] text-gray-400 block mb-2">
          Select Story Poster *
        </label>

        <div className="bg-[#0f0d13] border border-dashed border-orange-500/50 rounded-xl p-4 space-y-3">
          <input
            type="url"
            value={posterUrl}
            onChange={e => { setPosterUrl(e.target.value); if (e.target.value) setPosterFile(null); }}
            placeholder="Poster image URL (https://...)"
            className="w-full bg-[#16131c] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500"
          />
          <p className="text-center text-[10px] text-gray-500">— OR DIRECT UPLOAD —</p>
          <input
            ref={posterInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={e =>
              setPosterFile(e.target.files?.[0] || null)
            }
            className="w-full text-xs text-gray-300 file:bg-orange-500 file:text-white file:border-0 file:rounded-lg file:px-3 file:py-2 file:mr-3 file:font-bold"
          />

          {posterFile && (
            <div className="mt-3 text-xs text-orange-400 break-all">
              🖼️ {posterFile.name}

              <p className="text-gray-500 mt-1">
                {(posterFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          )}
        </div>

        <p className="text-[10px] text-gray-500 mt-2">
          Poster URL paste karo ya JPG, PNG, WEBP image phone se upload karo.
        </p>
      </div>

      <div>
        <label className="text-[10px] text-gray-400 block mb-2">
          Upload Real Episode 1 MP3 *
        </label>

        <div className="bg-[#0f0d13] border border-dashed border-orange-500/50 rounded-xl p-4">
          <input
            ref={audioInputRef}
            type="file"
            accept=".mp3,audio/mpeg"
            onChange={e =>
              setAudioFile(e.target.files?.[0] || null)
            }
            className="w-full text-xs text-gray-300 file:bg-orange-500 file:text-white file:border-0 file:rounded-lg file:px-3 file:py-2 file:mr-3 file:font-bold"
            required
          />

          {audioFile && (
            <div className="mt-3 text-xs text-orange-400 break-all">
              🎵 {audioFile.name}

              <p className="text-gray-500 mt-1">
                {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          )}
        </div>

        <p className="text-[10px] text-gray-500 mt-2">
          Your original Episode 1 MP3 will upload to the Supabase Episode bucket. Demo audio is not used.
        </p>
      </div>

      <div>
        <label className="text-[10px] text-gray-400 block mb-1">
          Series Description
        </label>

        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Write a brief description about the series..."
          className="w-full bg-[#0f0d13] border border-gray-800 rounded-xl p-3 text-xs text-white outline-none focus:border-orange-500 h-20 resize-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl text-xs transition-all shadow-lg cursor-pointer"
      >
        {loading
          ? '⏳ Uploading Poster & MP3...'
          : '✨ Upload Poster & Episode 1'}
      </button>
    </form>
  );
};
        
