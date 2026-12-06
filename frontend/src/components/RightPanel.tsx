import React, { useState } from 'react';
import { FileText, ListOrdered, Music, Play, Trash2 } from 'lucide-react';
import { Language, PlayableTrack } from '../types/music';
import { translations } from '../i18n/translations';

interface RightPanelProps {
  lang: Language;
  queue: PlayableTrack[];
  currentTrack: PlayableTrack | null;
  onPlayFromQueue: (track: PlayableTrack) => void;
  onRemoveFromQueue: (uid: string) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  lang,
  queue,
  currentTrack,
  onPlayFromQueue,
  onRemoveFromQueue,
}) => {
  const t = translations[lang];
  const [mode, setMode] = useState<'queue' | 'lyrics'>('queue');

  return (
    <aside className="w-72 shrink-0 glass-panel rounded-2xl p-4 flex flex-col h-full">
      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1 bg-white/5 p-1 rounded-xl mb-4">
        <button
          onClick={() => setMode('queue')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition ${
            mode === 'queue' ? 'bg-[#00f5d4]/20 text-[#00f5d4]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5" />
          {t.upNext}
        </button>
        <button
          onClick={() => setMode('lyrics')}
          className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition ${
            mode === 'lyrics' ? 'bg-[#9b5de5]/25 text-[#c79bff]' : 'text-zinc-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          {t.lyrics}
        </button>
      </div>

      {mode === 'queue' ? (
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {queue.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-10">{t.emptyQueue}</p>
          ) : (
            queue.map((item) => {
              const active = currentTrack?.uid === item.uid;
              return (
                <div
                  key={item.uid}
                  onClick={() => onPlayFromQueue(item)}
                  className={`group flex items-center justify-between gap-2 p-2 rounded-xl cursor-pointer transition ${
                    active
                      ? 'bg-[#00f5d4]/15 border border-[#00f5d4]/30'
                      : 'hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-zinc-900 shrink-0 flex items-center justify-center">
                      {item.cover_url ? (
                        <img src={item.cover_url} alt={item.title} className="w-full h-full object-cover" />
                      ) : (
                        <Music className="w-4 h-4 text-zinc-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-zinc-400 truncate">{item.artist}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {active && <Play className="w-3 h-3 text-[#00f5d4] fill-current" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFromQueue(item.uid);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-1">
          {currentTrack?.lyrics ? (
            <pre className="whitespace-pre-wrap font-sans text-xs leading-6 text-zinc-300">
              {currentTrack.lyrics}
            </pre>
          ) : (
            <p className="text-xs text-zinc-500 text-center py-10">{t.noLyrics}</p>
          )}
        </div>
      )}
    </aside>
  );
};
