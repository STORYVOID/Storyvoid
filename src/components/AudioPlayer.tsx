
import React, { useState, useEffect } from 'react';

interface AudioPlayerProps {
  currentPlayingEpisode: any;
  isPlaying: boolean;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrev: () => void;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  currentPlayingEpisode,
  isPlaying,
  togglePlayPause,
  playNext,
  playPrev,
  audioRef,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration || 0);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
    };
  }, [audioRef]);

  if (!currentPlayingEpisode) return null;

  const skipTime = (seconds: number) => {
    if (audioRef?.current) {
      audioRef.current.currentTime += seconds;
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    setCurrentTime(time);
    if (audioRef?.current) {
      audioRef.current.currentTime = time;
    }
  };

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const posterUrl =
    currentPlayingEpisode.poster_url ||
    currentPlayingEpisode.cover_url ||
    'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800';

  return (
    <>
      {/* Mini Player */}
      <div
        onClick={() => setIsExpanded(true)}
        className="fixed bottom-[52px] left-0 right-0 bg-[#16131c] border-t border-orange-500/40 p-2.5 px-4 z-40 shadow-2xl flex items-center justify-between cursor-pointer"
      >
        <div className="flex items-center space-x-3 truncate">
          <div className="w-9 h-9 bg-orange-500/20 rounded-lg flex items-center justify-center text-orange-400 font-bold text-xs shrink-0">
            ▶
          </div>
          <div className="truncate">
            <h4 className="text-xs font-bold text-white truncate">
              {currentPlayingEpisode.episode_title || 'Playing Episode'}
            </h4>
            <p className="text-[10px] text-gray-400 truncate">
              {currentPlayingEpisode.title}
            </p>
          </div>
        </div>

        <div
          className="flex items-center space-x-2 shrink-0"
          onClick={e => e.stopPropagation()}
        >
          <button onClick={() => skipTime(-10)}
            className="bg-gray-800 text-white p-1.5 rounded-lg text-[10px]">
            ↺10s
          </button>
          <button onClick={togglePlayPause}
            className="bg-orange-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs">
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button onClick={() => skipTime(10)}
            className="bg-gray-800 text-white p-1.5 rounded-lg text-[10px]">
            10s↻
          </button>
        </div>
      </div>

      {/* Full Screen Player */}
      {isExpanded && (
        <div className="fixed inset-x-0 top-0 bottom-[52px] z-50 bg-[#0e0c12] text-white flex flex-col px-5 pt-5 pb-6 overflow-y-auto">

          {/* Header */}
          <div className="relative flex items-center justify-between shrink-0 mb-5">
            <button
              onClick={() => setIsExpanded(false)}
              className="w-12 h-12 rounded-full bg-[#1c1a24] border border-white/15 flex items-center justify-center text-3xl text-white shadow-lg"
            >
              ←
            </button>

            <div className="absolute left-1/2 -translate-x-1/2 text-center">
              <div className="text-orange-400 font-bold text-sm tracking-[3px]">
                NOW PLAYING
              </div>
              <div className="text-gray-400 text-sm">
                Audio Story
              </div>
            </div>

            <div className="w-12" />
          </div>

          {/* Poster - Clear and Separate */}
          <div className="flex-1 min-h-0 flex flex-col justify-center">

            <div className="w-full aspect-square max-h-[48vh] mx-auto rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-[#17131c]">
              <img
                src={posterUrl}
                alt="Story Poster"
                className="w-full h-full object-contain"
              />
            </div>

            {/* Story Details Below Poster */}
            <div className="text-center mt-5 shrink-0">
              <h2 className="text-2xl font-bold text-white">
                {currentPlayingEpisode.title}
              </h2>

              <h3 className="text-lg font-semibold text-orange-400 mt-1">
                {currentPlayingEpisode.episode_title || 'Playing Episode'}
              </h3>

              <p className="text-sm text-gray-400 mt-2">
                Audio Episode
              </p>
            </div>
          </div>

          {/* Progress */}
          <div className="shrink-0 mt-5 space-y-3">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1.5 accent-orange-500 cursor-pointer"
            />

            <div className="flex justify-between text-sm text-gray-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="shrink-0 flex items-center justify-center gap-4 mt-6">

            <button
              onClick={() => skipTime(-10)}
              className="bg-[#191c29] border border-white/10 rounded-full px-4 py-3 text-sm"
            >
              ↺ 10s
            </button>

            <button onClick={playPrev} className="text-2xl">
              ⏮
            </button>

            <button
              onClick={togglePlayPause}
              className="w-20 h-20 bg-orange-500 rounded-full flex items-center justify-center text-white text-3xl shadow-xl"
            >
              {isPlaying ? '⏸' : '▶'}
            </button>

            <button onClick={playNext} className="text-2xl">
              ⏭
            </button>

            <button
              onClick={() => skipTime(10)}
              className="bg-[#191c29] border border-white/10 rounded-full px-4 py-3 text-sm"
            >
              10s ↻
            </button>
          </div>
        </div>
      )}
    </>
  );
};
