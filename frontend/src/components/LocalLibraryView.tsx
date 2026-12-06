import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, ListPlus, Music, Play, Plus } from 'lucide-react';
import { Language, LocalTrack, PlaylistItem, ViewMode } from '../types/music';
import { translations } from '../i18n/translations';
import { formatDuration } from '../utils/format';

interface LocalLibraryViewProps {
  lang: Language;
  tracks: LocalTrack[];
  loading: boolean;
  viewMode: ViewMode;
  currentTrackUid: string | null;
  playlists: PlaylistItem[];
  onPlayTrack: (track: LocalTrack, allTracks: LocalTrack[]) => void;
  onToggleFavorite: (trackId: number) => void;
  onAddToQueue: (track: LocalTrack) => void;
  onAddToPlaylist: (playlistId: number, trackId: number) => void;
}

export const LocalLibraryView: React.FC<LocalLibraryViewProps> = ({
  lang,
  tracks,
  loading,
  viewMode,
  currentTrackUid,
  playlists,
  onPlayTrack,
  onToggleFavorite,
  onAddToQueue,
  onAddToPlaylist,
}) => {
  const t = translations[lang];
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    track: LocalTrack;
  } | null>(null);

  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div key={idx} className="glass-card rounded-2xl p-3 animate-pulse space-y-3">
            <div className="aspect-square rounded-xl bg-white/10" />
            <div className="h-3.5 bg-white/10 rounded w-3/4" />
            <div className="h-3 bg-white/5 rounded w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (tracks.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center py-16 text-zinc-400">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4">
          <Music className="w-8 h-8 text-[#9b5de5]" />
        </div>
        <p className="text-sm max-w-md">{t.noLocalTracks}</p>
      </div>
    );
  }

  const handleContextMenu = (e: React.MouseEvent, track: LocalTrack) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, track });
  };

  return (
    <div className="relative" onClick={() => setContextMenu(null)}>
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {tracks.map((track, idx) => {
            const isActive = currentTrackUid === `local_${track.id}`;
            return (
              <motion.div
                key={track.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.25) }}
                draggable
                onDragStart={(e) => {
                  const ev = e as unknown as React.DragEvent;
                  ev.dataTransfer?.setData('text/track-id', String(track.id));
                }}
                onContextMenu={(e) => handleContextMenu(e, track)}
                onClick={() => onPlayTrack(track, tracks)}
                className={`group glass-card rounded-2xl p-3 cursor-pointer relative ${
                  isActive ? 'border-[#00f5d4]/60 shadow-neon-cyan' : ''
                }`}
              >
                <div className="relative aspect-square rounded-xl overflow-hidden bg-zinc-900 mb-3">
                  {track.cover_url ? (
                    <img
                      src={track.cover_url}
                      alt={track.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#9b5de5]/20 to-[#00f5d4]/10">
                      <Music className="w-10 h-10 text-zinc-500" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-[#00f5d4] text-zinc-950 flex items-center justify-center shadow-neon-cyan">
                      <Play className="w-5 h-5 fill-current" />
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(track.id);
                    }}
                    className="absolute top-2 end-2 p-1.5 rounded-full bg-black/50 backdrop-blur-md text-zinc-300 hover:text-[#00f5d4] transition"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        track.is_favorite ? 'fill-[#00f5d4] text-[#00f5d4]' : ''
                      }`}
                    />
                  </button>
                </div>
                <h3 className="text-sm font-semibold text-white truncate">{track.title}</h3>
                <div className="flex items-center justify-between mt-1 text-xs text-zinc-400">
                  <span className="truncate">{track.artist}</span>
                  <span className="shrink-0 ms-2 font-mono text-[11px]">
                    {formatDuration(track.duration)}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1.5">
          {tracks.map((track) => {
            const isActive = currentTrackUid === `local_${track.id}`;
            return (
              <div
                key={track.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/track-id', String(track.id));
                }}
                onContextMenu={(e) => handleContextMenu(e, track)}
                onClick={() => onPlayTrack(track, tracks)}
                className={`glass-card rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-4 cursor-pointer ${
                  isActive ? 'border-[#00f5d4]/60 shadow-neon-cyan' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-zinc-900 shrink-0 flex items-center justify-center">
                    {track.cover_url ? (
                      <img src={track.cover_url} alt={track.title} className="w-full h-full object-cover" />
                    ) : (
                      <Music className="w-4 h-4 text-zinc-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{track.title}</div>
                    <div className="text-xs text-zinc-400 truncate">{track.artist}</div>
                  </div>
                </div>
                <div className="hidden md:block text-xs text-zinc-400 truncate max-w-[180px]">
                  {track.album}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 text-zinc-400">
                    {track.format}
                  </span>
                  <span className="text-xs font-mono text-zinc-400 w-10 text-end">
                    {formatDuration(track.duration)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(track.id);
                    }}
                    className="p-1.5 rounded-lg hover:bg-white/10 transition"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        track.is_favorite ? 'fill-[#00f5d4] text-[#00f5d4]' : 'text-zinc-400'
                      }`}
                    />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Right-click Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-56 glass-panel rounded-xl p-1.5 shadow-2xl border border-white/15 bg-[#121218]/95"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              onAddToQueue(contextMenu.track);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-zinc-200 hover:bg-white/10 transition"
          >
            <ListPlus className="w-4 h-4 text-[#00f5d4]" />
            {t.addToQueue}
          </button>
          <button
            onClick={() => {
              onToggleFavorite(contextMenu.track.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-zinc-200 hover:bg-white/10 transition"
          >
            <Heart className="w-4 h-4 text-[#9b5de5]" />
            {t.toggleFavorite}
          </button>
          {playlists.length > 0 && (
            <div className="mt-1 pt-1 border-t border-white/10">
              <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-zinc-500">
                {t.addToPlaylist}
              </div>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => {
                    onAddToPlaylist(pl.id, contextMenu.track.id);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/10 transition"
                >
                  <Plus className="w-3.5 h-3.5 text-[#00f5d4]" />
                  <span className="truncate">{pl.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
