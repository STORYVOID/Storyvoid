
import React, { useState, useEffect } from 'react';

interface AudioPlayerProps {
  currentPlayingEpisode: any;
  isPlaying: boolean;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrev: () => void;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  activeTab: string;
  openPlayerSignal: number;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  currentPlayingEpisode,
  isPlaying,
  togglePlayPause,
  playNext,
  playPrev,
  audioRef,
  activeTab,
  openPlayerSignal,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    setIsExpanded(false);
  }, [activeTab]);

  // Story page se same episode tap karne par main player kholo
  useEffect(() => {
    if (openPlayerSignal > 0) {
      setIsDismissed(false);
      setIsExpanded(true);
    }
  }, [openPlayerSignal]);

  useEffect(() => {
    const audio = audioRef?.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration || 0);
    const handleAudioPlay = () => setIsDismissed(false);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('play', handleAudioPlay);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('play', handleAudioPlay);
    };
  }, [audioRef]);

  useEffect(() => {
    setIsDismissed(false);
    setIsExpanded(false);
  }, [currentPlayingEpisode?.id]);

  if (!currentPlayingEpisode || isDismissed) return null;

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

  const handleClose = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    if (isPlaying) {
      togglePlayPause();
    }

    setIsExpanded(false);
    setIsDismissed(true);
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
          <button
            onClick={() => skipTime(-10)}
            className="bg-gray-800 text-white p-1.5 rounded-lg text-[10px]"
          >
            ↺10s
          </button>

          <button
            onClick={togglePlayPause}
            className="bg-orange-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs"
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          <button
            onClick={() => skipTime(10)}
            className="bg-gray-800 text-white p-1.5 rounded-lg text-[10px]"
          >
            10s↻
          </button>

          <button
            onClick={handleClose}
            aria-label="Close player"
            className="w-7 h-7 rounded-full bg-[#292431] border border-white/15 text-white text-sm font-bold flex items-center justify-center hover:bg-red-600 transition-colors"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Expanded Player */}
      {isExpanded && (
        <div className="fixed inset-x-0 top-0 bottom-[52px] z-50 bg-[#0e0c12] text-white flex flex-col px-4 pt-4 pb-4 overflow-y-auto">
          <div className="relative flex items-center justify-between shrink-0 mb-3">
            <button
              onClick={() => setIsExpanded(false)}
              aria-label="Back"
              className="w-10 h-10 rounded-full bg-[#1c1a24] border border-white/15 flex items-center justify-center text-white text-2xl font-black"
            >
              <span className="scale-x-110">←</span>
            </button>

            <div className="absolute left-1/2 -translate-x-1/2 text-center">
              <div className="text-orange-400 font-bold text-xs tracking-[3px]">
                NOW PLAYING
              </div>

              <div className="text-white font-extrabold text-sm tracking-[2px] mt-1">
                STORYVOID
              </div>
            </div>

            <div className="w-10" />
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-center">
            <div className="w-full aspect-square max-h-[55vh] mx-auto rounded-3xl overflow-hidden border border-white/15 shadow-2xl bg-[#17131c]">
              <img
                src={posterUrl}
                alt="Story Poster"
                className="w-full h-full object-contain"
              />
            </div>

            <div className="text-center mt-3 shrink-0">
              <h2 className="text-lg font-bold text-white">
                {currentPlayingEpisode.title}
              </h2>

              <h3 className="text-sm font-semibold text-orange-400 mt-1">
                {currentPlayingEpisode.episode_title || 'Playing Episode'}
              </h3>
            </div>
          </div>

          <div className="shrink-0 mt-3 px-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1 accent-orange-500 cursor-pointer"
            />

            <div className="flex justify-between text-xs text-gray-400 mt-2">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-center gap-4 mt-5">
            <button
              onClick={() => skipTime(-10)}
              className="bg-[#191c29] border border-white/10 rounded-full px-3 py-2 text-[11px] font-semibold"
            >
              ↺ 10s
            </button>

            <button
              onClick={playPrev}
              aria-label="Previous episode"
              className="text-white text-lg px-1"
            >
              ⏮
            </button>

            <button
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-14 h-14 bg-orange-500 rounded-full flex items-center justify-center text-white text-xl shadow-xl"
            >
              {isPlaying ? '⏸' : '▶'}
            </button>

            <button
              onClick={playNext}
              aria-label="Next episode"
              className="text-white text-lg px-1"
            >
              ⏭
            </button>

            <button
              onClick={() => skipTime(10)}
              className="bg-[#191c29] border border-white/10 rounded-full px-3 py-2 text-[11px] font-semibold"
            >
              10s ↻
            </button>
          </div>
        </div>
      )}
    </>
  );
};
