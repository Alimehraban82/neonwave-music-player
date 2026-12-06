import React from 'react';
import { Activity, Sliders } from 'lucide-react';
import { Language, VisualizerMode } from '../types/music';
import { translations } from '../i18n/translations';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../utils/audioEngine';

interface EqualizerViewProps {
  lang: Language;
  eqBands: number[];
  eqPreset: string;
  onChangeBand: (index: number, value: number) => void;
  onSelectPreset: (preset: string) => void;
  visualizerEnabled: boolean;
  visualizerMode: VisualizerMode;
  onToggleVisualizer: (enabled: boolean) => void;
  onChangeVisualizerMode: (mode: VisualizerMode) => void;
}

export const EqualizerView: React.FC<EqualizerViewProps> = ({
  lang,
  eqBands,
  eqPreset,
  onChangeBand,
  onSelectPreset,
  visualizerEnabled,
  visualizerMode,
  onToggleVisualizer,
  onChangeVisualizerMode,
}) => {
  const t = translations[lang];

  const presetLabels: Record<string, string> = {
    flat: t.presetFlat,
    bass: t.presetBass,
    vocal: t.presetVocal,
    electronic: t.presetElectronic,
    rock: t.presetRock,
    night: t.presetNight,
  };

  return (
    <div className="space-y-6">
      {/* 10-Band Graphic Equalizer */}
      <div className="glass-panel rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-[#00f5d4]" />
            <h2 className="text-base font-bold text-white">{t.eqTitle}</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {Object.keys(EQ_PRESETS).map((key) => (
              <button
                key={key}
                onClick={() => onSelectPreset(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition ${
                  eqPreset === key
                    ? 'bg-[#00f5d4]/20 text-[#00f5d4] border border-[#00f5d4]/40 shadow-neon-cyan'
                    : 'bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10'
                }`}
              >
                {presetLabels[key] || key}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-3 pt-4" dir="ltr">
          {EQ_FREQUENCIES.map((freq, idx) => {
            const val = eqBands[idx] ?? 0;
            const label = freq >= 1000 ? `${freq / 1000}k` : `${freq}`;
            return (
              <div key={freq} className="flex flex-col items-center gap-3">
                <span className="text-[11px] font-mono text-[#00f5d4]">
                  {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                </span>
                <div className="h-44 flex items-center justify-center">
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    onChange={(e) => onChangeBand(idx, parseFloat(e.target.value))}
                    className="neon-range w-40 -rotate-90"
                  />
                </div>
                <span className="text-[11px] text-zinc-400 font-mono">{label}Hz</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Visualizer Controls */}
      <div className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Activity className="w-5 h-5 text-[#9b5de5]" />
          <div>
            <h3 className="text-sm font-semibold text-white">{t.visualizerSettings}</h3>
            <p className="text-xs text-zinc-400">{t.visualizerToggle}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => onToggleVisualizer(!visualizerEnabled)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              visualizerEnabled
                ? 'bg-[#00f5d4] text-zinc-950 shadow-neon-cyan'
                : 'bg-white/5 text-zinc-300 border border-white/10'
            }`}
          >
            {visualizerEnabled ? 'ON' : 'OFF'}
          </button>

          <div className="flex bg-white/5 border border-white/10 rounded-xl p-1">
            <button
              onClick={() => onChangeVisualizerMode('bars')}
              className={`px-3 py-1 rounded-lg text-xs transition ${
                visualizerMode === 'bars'
                  ? 'bg-[#9b5de5]/30 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.visualizerBars}
            </button>
            <button
              onClick={() => onChangeVisualizerMode('wave')}
              className={`px-3 py-1 rounded-lg text-xs transition ${
                visualizerMode === 'wave'
                  ? 'bg-[#9b5de5]/30 text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {t.visualizerWave}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
