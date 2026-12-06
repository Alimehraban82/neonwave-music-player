import React, { useEffect, useRef } from 'react';
import {
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Language, PlayableTrack, RepeatMode, VisualizerMode } from '../types/music';
import { translations } from '../i18n/translations';
import { audioEngine } from '../utils/audioEngine';
import { formatDuration } from '../utils/format';

interface PlayerBarProps {
  lang: Language;
  currentTrack: PlayableTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  visualizerEnabled: boolean;
  visualizerMode: VisualizerMode;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  lang,
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeatMode,
  visualizerEnabled,
  visualizerMode,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
}) => {
  const t = translations[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!visualizerEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const render = () => {
      const analyser = audioEngine.getAnalyser();
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      if (analyser && isPlaying) {
        if (visualizerMode === 'bars') {
          const bufferLen = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLen);
          analyser.getByteFrequencyData(dataArray);
          const bars = 28;
          const step = Math.max(1, Math.floor(bufferLen / bars));
          const barW = width / bars - 2;
          for (let i = 0; i < bars; i++) {
            const val = dataArray[i * step] / 255;
            const barH = Math.max(3, val * height);
            const grad = ctx.createLinearGradient(0, height, 0, height - barH);
            grad.addColorStop(0, '#9b5de5');
            grad.addColorStop(1, '#00f5d4');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.roundRect(i * (barW + 2), height - barH, barW, barH, 2);
            ctx.fill();
          }
        } else {
          const bufferLen = analyser.fftSize;
          const dataArray = new Uint8Array(bufferLen);
          analyser.getByteTimeDomainData(dataArray);
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#00f5d4';
          ctx.beginPath();
          const slice = width / bufferLen;
          let x = 0;
          for (let i = 0; i < bufferLen; i++) {
            const v = dataArray[i] / 128.0;
            const y = (v * height) / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += slice;
          }
          ctx.lineTo(width, height / 2);
          ctx.stroke();
        }
      }
      rafId = requestAnimationFrame(render);
    };
    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [visualizerEnabled, visualizerMode, isPlaying]);

  return (
    <footer className="glass-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-4 shadow-2xl">
      {/* Track Info */}
      <div className="flex items-center gap-3 w-64 min-w-0">
        <div
          className={`w-12 h-12 rounded-full overflow-hidden bg-zinc-900 border border-[#00f5d4]/30 shrink-0 flex items-center justify-center ${
            isPlaying ? 'animate-spin-slow shadow-neon-cyan' : ''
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

      {/* Center Controls + Seekbar */}
      <div className="flex-1 max-w-xl flex flex-col items-center gap-1.5">
        <div className="flex items-center gap-4" dir="ltr">
          <button
            onClick={onToggleShuffle}
            className={`p-1.5 rounded-lg transition ${
              shuffle ? 'text-[#00f5d4]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button onClick={onPrev} className="p-1.5 text-zinc-300 hover:text-white transition">
            <SkipBack className="w-5 h-5" />
          </button>
          <button
            onClick={onTogglePlay}
            className="w-10 h-10 rounded-full bg-gradient-to-r from-[#00f5d4] to-[#9b5de5] text-zinc-950 flex items-center justify-center shadow-neon-cyan hover:scale-105 transition"
          >
            {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
          </button>
          <button onClick={onNext} className="p-1.5 text-zinc-300 hover:text-white transition">
            <SkipForward className="w-5 h-5" />
          </button>
          <button
            onClick={onCycleRepeat}
            className={`p-1.5 rounded-lg transition ${
              repeatMode !== 'off' ? 'text-[#00f5d4]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full flex items-center gap-2.5" dir="ltr">
          <span className="text-[11px] font-mono text-zinc-400 w-10 text-end">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 1)}
            onChange={(e) => onSeek(parseFloat(e.target.value))}
            className="neon-range flex-1"
          />
          <span className="text-[11px] font-mono text-zinc-400 w-10">
            {formatDuration(duration)}
          </span>
        </div>
      </div>

      {/* Right Visualizer + Volume */}
      <div className="hidden md:flex items-center gap-4 w-64 justify-end">
        {visualizerEnabled && (
          <canvas ref={canvasRef} width={110} height={34} className="rounded-md opacity-90" />
        )}
        <div className="flex items-center gap-2" dir="ltr">
          <button onClick={onToggleMute} className="text-zinc-300 hover:text-[#00f5d4] transition">
            {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="neon-range w-20"
          />
        </div>
      </div>
    </footer>
  );
};
