import React, { useEffect, useState } from 'react';
import { ListMusic, Music, Play, Plus, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { translations } from '../i18n/translations';
import { Language, LocalTrack, PlaylistItem } from '../types/music';
import { formatDuration } from '../utils/format';

interface PlaylistsViewProps {
  lang: Language;
  playlists: PlaylistItem[];
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (id: number) => void;
  onAddTrackToPlaylist: (playlistId: number, trackId: number) => Promise<void>;
  onPlayTrack: (track: LocalTrack, allTracks: LocalTrack[]) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  lang,
  playlists,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddTrackToPlaylist,
  onPlayTrack,
}) => {
  const t = translations[lang];
  const [name, setName] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tracks, setTracks] = useState<LocalTrack[]>([]);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  useEffect(() => {
    if (selectedId) {
      api.getPlaylistTracks(selectedId).then(setTracks).catch(() => setTracks([]));
    } else {
      setTracks([]);
    }
  }, [selectedId]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreatePlaylist(name.trim());
    setName('');
  };

  const handleDrop = async (e: React.DragEvent, playlistId: number) => {
    e.preventDefault();
    setDragOverId(null);
    const tid = Number(e.dataTransfer.getData('text/track-id'));
    if (tid) {
      await onAddTrackToPlaylist(playlistId, tid);
      if (selectedId === playlistId) {
        const updated = await api.getPlaylistTracks(playlistId);
        setTracks(updated);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Create Playlist */}
      <form onSubmit={handleCreate} className="glass-panel rounded-2xl p-4 flex gap-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t.playlistNamePlaceholder}
          className="flex-1 bg-white/5 border border-white/10 focus:border-[#00f5d4]/60 rounded-xl px-4 py-2 text-sm text-white outline-none"
        />
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-[#00f5d4] text-zinc-950 font-semibold text-sm flex items-center gap-1.5 hover:opacity-90 transition"
        >
          <Plus className="w-4 h-4" />
          {t.create}
        </button>
      </form>

      {/* Playlists Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {playlists.map((pl) => (
          <div
            key={pl.id}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverId(pl.id);
            }}
            onDragLeave={() => setDragOverId(null)}
            onDrop={(e) => handleDrop(e, pl.id)}
            onClick={() => setSelectedId(pl.id === selectedId ? null : pl.id)}
            className={`glass-card rounded-2xl p-4 cursor-pointer flex items-center justify-between gap-3 ${
              selectedId === pl.id ? 'border-[#00f5d4]/60 shadow-neon-cyan' : ''
            } ${dragOverId === pl.id ? 'border-[#9b5de5] bg-[#9b5de5]/10' : ''}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#9b5de5]/30 to-[#00f5d4]/20 flex items-center justify-center shrink-0 overflow-hidden">
                {pl.cover_url ? (
                  <img src={pl.cover_url} alt={pl.name} className="w-full h-full object-cover" />
                ) : (
                  <ListMusic className="w-5 h-5 text-[#00f5d4]" />
                )}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white truncate">{pl.name}</h3>
                <p className="text-xs text-zinc-400">
                  {pl.track_count} {t.tracksCount}
                </p>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeletePlaylist(pl.id);
                if (selectedId === pl.id) setSelectedId(null);
              }}
              className="p-2 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-white/5 transition"
              title={t.deletePlaylist}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Selected Playlist Tracks */}
      {selectedId !== null && (
        <div className="glass-panel rounded-2xl p-4 space-y-2">
          {tracks.length === 0 ? (
            <p className="text-xs text-zinc-400 text-center py-6">{t.dropToPlaylist}</p>
          ) : (
            tracks.map((tr) => (
              <div
                key={tr.id}
                onClick={() => onPlayTrack(tr, tracks)}
                className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/5 cursor-pointer transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Play className="w-3.5 h-3.5 text-[#00f5d4] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm text-white truncate">{tr.title}</div>
                    <div className="text-xs text-zinc-400 truncate">{tr.artist}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-zinc-400">{formatDuration(tr.duration)}</span>
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      await api.removeTrackFromPlaylist(selectedId, tr.id);
                      setTracks((prev) => prev.filter((item) => item.id !== tr.id));
                    }}
                    className="p-1 text-zinc-400 hover:text-rose-400"
                    title={t.removeFromPlaylist}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
