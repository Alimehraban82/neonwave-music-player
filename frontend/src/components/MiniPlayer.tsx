import React from 'react';
import { Maximize2, Music, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { Language, PlayableTrack } from '../types/music';
import { translations } from '../i18n/translations';

interface MiniPlayerProps {
  lang: Language;
  currentTrack: PlayableTrack | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onExpand: () => void;
}

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  lang,
  currentTrack,
  isPlaying,
  onTogglePlay,
  onNext,
  onPrev,
  onExpand,
}) => {
  const t = translations[lang];

  return (
    <div className="h-screen w-screen flex items-center justify-center p-4 bg-[#09090b]">
      <div className="glass-panel rounded-2xl p-4 w-full max-w-sm flex items-center justify-between gap-3 shadow-neon-cyan border-[#00f5d4]/30">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-12 h-12 rounded-full overflow-hidden bg-zinc-900 shrink-0 flex items-center justify-center ${
              isPlaying ? 'animate-spin-slow' : ''
            }`}
          >
            {currentTrack?.cover_url ? (
              <img src={currentTrack.cover_url} alt={currentTrack.title} className="w-full h-full object-cover" />
            ) : (
              <Music className="w-5 h-5 text-[#00f5d4]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {currentTrack ? currentTrack.title : t.nothingPlaying}
            </div>
            <div className="text-xs text-zinc-400 truncate">
              {currentTrack ? currentTrack.artist : 'NeonWave'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0" dir="ltr">
          <button onClick={onPrev} className="p-1.5 text-zinc-300 hover:text-white">
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            onClick={onTogglePlay}
            className="w-9 h-9 rounded-full bg-[#00f5d4] text-zinc-950 flex items-center justify-center"
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <button onClick={onNext} className="p-1.5 text-zinc-300 hover:text-white">
            <SkipForward className="w-4 h-4" />
          </button>
          <button
            onClick={onExpand}
            title={t.expandPlayer}
            className="p-1.5 text-zinc-400 hover:text-[#00f5d4]"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
