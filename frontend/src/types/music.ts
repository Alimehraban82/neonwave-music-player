export type Language = 'fa' | 'en';
export type NavTab = 'library' | 'online' | 'playlists' | 'favorites' | 'equalizer' | 'settings';
export type ViewMode = 'grid' | 'list';
export type SortField = 'added_at' | 'artist' | 'title' | 'duration';
export type RepeatMode = 'off' | 'all' | 'one';
export type VisualizerMode = 'bars' | 'wave';

export interface PlayableTrack {
  uid: string;
  id?: number;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover_url: string | null;
  stream_url: string;
  is_online: boolean;
  is_favorite?: boolean;
  format?: string;
  quality?: string;
  provider?: string;
  lyrics?: string | null;
}

export interface LocalTrack {
  id: number;
  file_path: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover_url: string | null;
  format: string;
  bitrate: number | null;
  file_size: number;
  is_favorite: boolean;
  added_at: string;
  lyrics: string | null;
}

export interface OnlineTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  cover_url: string | null;
  stream_url: string;
  download_url: string;
  quality: string;
  provider: string;
  source_page?: string | null;
  is_ytdlp: boolean;
}

export interface FolderItem {
  id: number;
  path: string;
  added_at: string;
  track_count: number;
}

export interface PlaylistItem {
  id: number;
  name: string;
  description: string;
  created_at: string;
  track_count: number;
  cover_url: string | null;
}

export interface DownloadTask {
  task_id: string;
  title: string;
  artist: string;
  status: 'pending' | 'downloading' | 'tagging' | 'completed' | 'error';
  progress: number;
  downloaded_bytes: number;
  total_bytes: number;
  file_path?: string | null;
  track_id?: number | null;
  error?: string | null;
}

export interface AppSettings {
  download_dir: string;
  language: Language;
  visualizer_enabled: boolean;
  visualizer_mode: VisualizerMode;
  eq_preset: string;
  eq_bands: number[];
}
