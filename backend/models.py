from typing import List, Optional
from pydantic import BaseModel


class TrackOut(BaseModel):
    id: int
    file_path: str
    title: str
    artist: str
    album: str
    duration: float
    cover_url: Optional[str] = None
    format: str
    bitrate: Optional[int] = None
    file_size: int
    is_favorite: bool = False
    added_at: str
    lyrics: Optional[str] = None


class FolderIn(BaseModel):
    path: str


class FolderOut(BaseModel):
    id: int
    path: str
    added_at: str
    track_count: int = 0


class PlaylistIn(BaseModel):
    name: str
    description: Optional[str] = ""


class PlaylistOut(BaseModel):
    id: int
    name: str
    description: str
    created_at: str
    track_count: int = 0
    cover_url: Optional[str] = None


class PlaylistTrackAction(BaseModel):
    track_id: int


class OnlineTrackOut(BaseModel):
    id: str
    title: str
    artist: str
    album: Optional[str] = ""
    duration: Optional[float] = 0.0
    cover_url: Optional[str] = None
    stream_url: str
    download_url: str
    quality: str = "320kbps"
    provider: str
    source_page: Optional[str] = None
    is_ytdlp: bool = False


class DownloadRequest(BaseModel):
    id: str
    title: str
    artist: str
    album: Optional[str] = ""
    cover_url: Optional[str] = None
    download_url: str
    provider: str
    quality: Optional[str] = "320kbps"
    is_ytdlp: bool = False


class DownloadTaskOut(BaseModel):
    task_id: str
    title: str
    artist: str
    status: str  # pending | downloading | tagging | completed | error
    progress: float
    downloaded_bytes: int
    total_bytes: int
    file_path: Optional[str] = None
    track_id: Optional[int] = None
    error: Optional[str] = None


class SettingsUpdate(BaseModel):
    download_dir: Optional[str] = None
    language: Optional[str] = None
    visualizer_enabled: Optional[bool] = None
    visualizer_mode: Optional[str] = None
    eq_preset: Optional[str] = None
    eq_bands: Optional[List[float]] = None
