import {
  AppSettings,
  DownloadTask,
  FolderItem,
  LocalTrack,
  OnlineTrack,
  PlaylistItem,
  SortField,
} from '../types/music';

const API_BASE = '';

async function request<T>(path: string, options?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 20000);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(text || `HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  getTracks: (q = '', sort: SortField = 'added_at', order: 'asc' | 'desc' = 'desc') => {
    const params = new URLSearchParams({ sort, order });
    if (q.trim()) params.set('q', q.trim());
    return request<LocalTrack[]>(`/api/tracks?${params.toString()}`);
  },
  getFavorites: () => request<LocalTrack[]>('/api/favorites'),
  toggleFavorite: (trackId: number) =>
    request<{ track_id: number; is_favorite: boolean }>(`/api/tracks/${trackId}/favorite`, {
      method: 'POST',
    }),
  getFolders: () => request<FolderItem[]>('/api/folders'),
  addFolder: (path: string) =>
    request<{ folder: FolderItem; processed: number; removed: number }>('/api/folders', {
      method: 'POST',
      body: JSON.stringify({ path }),
    }),
  pickFolder: () => request<{ path: string | null }>('/api/folders/pick', { method: 'POST' }),
  deleteFolder: (id: number) => request<{ deleted: boolean }>(`/api/folders/${id}`, { method: 'DELETE' }),
  rescanFolders: () => request<{ processed: number; removed: number }>('/api/folders/rescan', { method: 'POST' }),
  getPlaylists: () => request<PlaylistItem[]>('/api/playlists'),
  createPlaylist: (name: string, description = '') =>
    request<PlaylistItem>('/api/playlists', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    }),
  deletePlaylist: (id: number) =>
    request<{ deleted: boolean }>(`/api/playlists/${id}`, { method: 'DELETE' }),
  getPlaylistTracks: (id: number) => request<LocalTrack[]>(`/api/playlists/${id}/tracks`),
  addTrackToPlaylist: (playlistId: number, trackId: number) =>
    request<{ added: boolean }>(`/api/playlists/${playlistId}/tracks`, {
      method: 'POST',
      body: JSON.stringify({ track_id: trackId }),
    }),
  removeTrackFromPlaylist: (playlistId: number, trackId: number) =>
    request<{ removed: boolean }>(`/api/playlists/${playlistId}/tracks/${trackId}`, {
      method: 'DELETE',
    }),
  searchOnline: (q: string, fallback = true) =>
    request<OnlineTrack[]>(
      `/api/online/search?q=${encodeURIComponent(q)}&fallback=${fallback ? 'true' : 'false'}`,
      { timeoutMs: 18000 }
    ),
  startDownload: (track: OnlineTrack) =>
    request<DownloadTask>('/api/online/download', {
      method: 'POST',
      body: JSON.stringify({
        id: track.id,
        title: track.title,
        artist: track.artist,
        album: track.album,
        cover_url: track.cover_url,
        download_url: track.download_url,
        provider: track.provider,
        quality: track.quality,
        is_ytdlp: track.is_ytdlp,
      }),
    }),
  getDownloadStatus: (taskId: string) => request<DownloadTask>(`/api/downloads/${taskId}`),
  getSettings: () => request<AppSettings>('/api/settings'),
  updateSettings: (updates: Partial<AppSettings>) =>
    request<AppSettings>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }),
  buildProxyStreamUrl: (rawUrl: string, isYtdlp = false) =>
    `/api/stream/proxy?url=${encodeURIComponent(rawUrl)}&ytdlp=${isYtdlp ? 'true' : 'false'}`,
  buildLocalStreamUrl: (trackId: number) => `/api/tracks/${trackId}/stream`,
};
