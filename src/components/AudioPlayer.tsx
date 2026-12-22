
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

  const formatTime = (timeInSeconds: number) => {
    if (isNaN(timeInSeconds)) return '0:00';

    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);

    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const posterUrl =
    currentPlayingEpisode.poster_url ||
    currentPlayingEpisode.cover_url ||
    'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=1200';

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
            className="bg-gray-800 hover:bg-gray-700 text-white p-1.5 rounded-lg text-[10px]"
          >
            ↺10s
          </button>

          <button
            onClick={togglePlayPause}
            className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-md"
          >
            {isPlaying ? '⏸' : '▶'}
          </button>

          <button
            onClick={() => skipTime(10)}
            className="bg-gray-800 hover:bg-gray-700 text-white p-1.5 rounded-lg text-[10px]"
          >
            10s↻
          </button>
        </div>
      </div>

      {/* Expanded Player */}
      {isExpanded && (
        <div className="fixed inset-x-0 top-0 bottom-[52px] z-50 bg-[#0e0c12] flex flex-col px-4 pt-5 pb-6 gap-4">

          {/* Header and Back Button */}
          <div className="relative z-20 flex items-center justify-between shrink-0">
            <button
              onClick={() => setIsExpanded(false)}
              className="flex items-center gap-2 px-4 py-3 rounded-full bg-[#24212c] border border-white/20 text-white font-bold text-sm shadow-lg active:scale-95"
            >
              <span className="text-xl leading-none">←</span>
              BACK
            </button>

            <div className="text-center flex-1 pl-3">
              <span className="text-[10px] tracking-[3px] text-orange-400 uppercase font-bold">
                Now Playing
              </span>
              <h3 className="text-sm font-bold text-white truncate">
                {currentPlayingEpisode.title}
              </h3>
            </div>

            <div className="w-[65px] shrink-0" />
          </div>

          {/* Poster Area - Only this area has the image */}
          <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded-3xl border border-white/15 shadow-2xl bg-[#17131c]">

            <img
              src={posterUrl}
              alt="Story Poster"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />

            {/* Light overlay: keep poster visible */}
            <div className="absolute inset-0 bg-black/20" />

            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/25" />

            {/* Episode Information */}
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-5">
              <h2 className="text-2xl sm:text-3xl font-bold text-white drop-shadow-lg leading-snug">
                {currentPlayingEpisode.episode_title || 'Playing Episode'}
              </h2>

              <p className="text-base font-semibold text-white mt-3 drop-shadow-lg">
                {currentPlayingEpisode.title}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="shrink-0 space-y-3 px-1">
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1.5 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-orange-500"
            />

            <div className="flex justify-between text-xs text-white font-semibold">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Playback Controls */}
          <div className="shrink-0 flex items-center justify-center gap-4 pb-1">

            <button
              onClick={() => skipTime(-10)}
              className="text-white text-xs font-semibold bg-gray-900 border border-white/15 px-3 py-3 rounded-xl"
            >
              ↺ 10s
            </button>

            <button
              onClick={playPrev}
              className="text-white text-xl px-1"
            >
              ⏮
            </button>

            <button
              onClick={togglePlayPause}
              className="w-16 h-16 bg-orange-500 hover:bg-orange-600 rounded-full flex items-center justify-center text-white text-2xl shadow-xl"
            >
              {isPlaying ? '⏸' : '▶'}
            </button>

            <button
              onClick={playNext}
              className="text-white text-xl px-1"
            >
              ⏭
            </button>

            <button
              onClick={() => skipTime(10)}
              className="text-white text-xs font-semibold bg-gray-900 border border-white/15 px-3 py-3 rounded-xl"
            >
              10s ↻
            </button>

          </div>
        </div>
      )}
    </>
  );
};
