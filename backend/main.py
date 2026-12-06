import mimetypes
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.config import COVERS_DIR, FRONTEND_DIST_DIR
from backend.database import (
    db_session,
    get_all_settings,
    init_db,
    row_to_track,
    update_settings,
)
from backend.models import (
    DownloadRequest,
    DownloadTaskOut,
    FolderIn,
    FolderOut,
    OnlineTrackOut,
    PlaylistIn,
    PlaylistOut,
    PlaylistTrackAction,
    SettingsUpdate,
    TrackOut,
)
from backend.providers import search_all_providers
from backend.services.downloader import (
    get_download_task,
    list_download_tasks,
    start_download,
)
from backend.services.proxy import proxy_audio_stream
from backend.services.scanner import scan_all_folders, scan_folder

app = FastAPI(title="NeonWave Music Player API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Length", "Content-Range", "Accept-Ranges"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


@app.get("/api/health")
def health_check() -> Dict[str, str]:
    return {"status": "ok", "app": "NeonWave"}


# ---------------------------------------------------------------------------
# Local Library & Tracks
# ---------------------------------------------------------------------------


@app.get("/api/tracks", response_model=List[TrackOut])
def list_tracks(
    q: Optional[str] = None,
    sort: str = Query("added_at", regex="^(added_at|artist|title|duration)$"),
    order: str = Query("desc", regex="^(asc|desc)$"),
) -> List[Dict[str, Any]]:
    sort_col = {
        "added_at": "t.added_at",
        "artist": "LOWER(t.artist)",
        "title": "LOWER(t.title)",
        "duration": "t.duration",
    }[sort]
    sort_dir = "ASC" if order == "asc" else "DESC"

    sql = """
        SELECT t.*, CASE WHEN f.track_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite
        FROM tracks t
        LEFT JOIN favorites f ON t.id = f.track_id
    """
    params: List[Any] = []
    if q and q.strip():
        like = f"%{q.strip()}%"
        sql += " WHERE t.title LIKE ? OR t.artist LIKE ? OR t.album LIKE ?"
        params.extend([like, like, like])

    sql += f" ORDER BY {sort_col} {sort_dir}"

    with db_session() as conn:
        rows = conn.execute(sql, params).fetchall()
    return [row_to_track(r) for r in rows]


@app.get("/api/tracks/{track_id}/stream")
def stream_local_track(track_id: int):
    with db_session() as conn:
        row = conn.execute("SELECT file_path FROM tracks WHERE id = ?", (track_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Track not found")

    fpath = Path(row["file_path"])
    if not fpath.exists():
        raise HTTPException(status_code=404, detail="Audio file missing from disk")

    mime, _ = mimetypes.guess_type(str(fpath))
    return FileResponse(
        path=str(fpath),
        media_type=mime or "audio/mpeg",
        headers={
            "Accept-Ranges": "bytes",
            "Access-Control-Allow-Origin": "*",
        },
    )


@app.get("/api/covers/{filename}")
def get_cover(filename: str):
    safe_name = Path(filename).name
    target = COVERS_DIR / safe_name
    if not target.exists():
        raise HTTPException(status_code=404, detail="Cover not found")
    return FileResponse(str(target))


# ---------------------------------------------------------------------------
# Favorites
# ---------------------------------------------------------------------------


@app.get("/api/favorites", response_model=List[TrackOut])
def list_favorites() -> List[Dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT t.*, 1 AS is_favorite
            FROM tracks t
            INNER JOIN favorites f ON t.id = f.track_id
            ORDER BY f.created_at DESC
            """
        ).fetchall()
    return [row_to_track(r) for r in rows]


@app.post("/api/tracks/{track_id}/favorite")
def toggle_favorite(track_id: int) -> Dict[str, Any]:
    with db_session() as conn:
        exists = conn.execute("SELECT id FROM tracks WHERE id = ?", (track_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="Track not found")
        fav = conn.execute(
            "SELECT track_id FROM favorites WHERE track_id = ?", (track_id,)
        ).fetchone()
        if fav:
            conn.execute("DELETE FROM favorites WHERE track_id = ?", (track_id,))
            return {"track_id": track_id, "is_favorite": False}
        conn.execute(
            "INSERT INTO favorites (track_id, created_at) VALUES (?, ?)",
            (track_id, datetime.utcnow().isoformat()),
        )
        return {"track_id": track_id, "is_favorite": True}


# ---------------------------------------------------------------------------
# Folders & Scanner
# ---------------------------------------------------------------------------


@app.get("/api/folders", response_model=List[FolderOut])
def list_folders() -> List[Dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT f.id, f.path, f.added_at, COUNT(t.id) AS track_count
            FROM folders f
            LEFT JOIN tracks t ON t.folder_path = f.path
            GROUP BY f.id
            ORDER BY f.added_at DESC
            """
        ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/folders")
def add_folder(payload: FolderIn) -> Dict[str, Any]:
    target = Path(payload.path).expanduser()
    if not target.exists() or not target.is_dir():
        raise HTTPException(status_code=400, detail="Folder path does not exist")

    resolved = str(target.resolve())
    now = datetime.utcnow().isoformat()
    with db_session() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO folders (path, added_at) VALUES (?, ?)",
            (resolved, now),
        )
        folder_row = conn.execute(
            "SELECT id, path, added_at FROM folders WHERE path = ?", (resolved,)
        ).fetchone()

    processed, removed = scan_folder(resolved)
    return {
        "folder": dict(folder_row),
        "processed": processed,
        "removed": removed,
    }


@app.delete("/api/folders/{folder_id}")
def remove_folder(folder_id: int) -> Dict[str, Any]:
    with db_session() as conn:
        row = conn.execute("SELECT path FROM folders WHERE id = ?", (folder_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Folder not found")
        conn.execute("DELETE FROM tracks WHERE folder_path = ?", (row["path"],))
        conn.execute("DELETE FROM folders WHERE id = ?", (folder_id,))
    return {"deleted": True, "id": folder_id}


@app.post("/api/folders/rescan")
def rescan_library() -> Dict[str, int]:
    return scan_all_folders()


@app.post("/api/folders/pick")
def pick_folder_dialog() -> Dict[str, Optional[str]]:
    """Open native OS folder picker when running locally on Windows/Desktop."""
    try:
        import tkinter as tk
        from tkinter import filedialog

        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        selected = filedialog.askdirectory(title="Select Music Folder")
        root.destroy()
        return {"path": selected or None}
    except Exception:
        return {"path": None}


# ---------------------------------------------------------------------------
# Playlists
# ---------------------------------------------------------------------------


@app.get("/api/playlists", response_model=List[PlaylistOut])
def list_playlists() -> List[Dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT p.id, p.name, p.description, p.created_at,
                   COUNT(pt.track_id) AS track_count,
                   (
                       SELECT t.cover_filename
                       FROM playlist_tracks pt2
                       JOIN tracks t ON t.id = pt2.track_id
                       WHERE pt2.playlist_id = p.id AND t.cover_filename IS NOT NULL
                       ORDER BY pt2.position ASC
                       LIMIT 1
                   ) AS cover_filename
            FROM playlists p
            LEFT JOIN playlist_tracks pt ON p.id = pt.playlist_id
            GROUP BY p.id
            ORDER BY p.created_at DESC
            """
        ).fetchall()
    result = []
    for r in rows:
        d = dict(r)
        cf = d.pop("cover_filename", None)
        d["cover_url"] = f"/api/covers/{cf}" if cf else None
        result.append(d)
    return result


@app.post("/api/playlists", response_model=PlaylistOut)
def create_playlist(payload: PlaylistIn) -> Dict[str, Any]:
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Playlist name is required")
    now = datetime.utcnow().isoformat()
    with db_session() as conn:
        cur = conn.execute(
            "INSERT INTO playlists (name, description, created_at) VALUES (?, ?, ?)",
            (name, payload.description or "", now),
        )
        pid = cur.lastrowid
    return {
        "id": pid,
        "name": name,
        "description": payload.description or "",
        "created_at": now,
        "track_count": 0,
        "cover_url": None,
    }


@app.delete("/api/playlists/{playlist_id}")
def delete_playlist(playlist_id: int) -> Dict[str, Any]:
    with db_session() as conn:
        conn.execute("DELETE FROM playlists WHERE id = ?", (playlist_id,))
    return {"deleted": True, "id": playlist_id}


@app.get("/api/playlists/{playlist_id}/tracks", response_model=List[TrackOut])
def get_playlist_tracks(playlist_id: int) -> List[Dict[str, Any]]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT t.*, CASE WHEN f.track_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite
            FROM playlist_tracks pt
            JOIN tracks t ON t.id = pt.track_id
            LEFT JOIN favorites f ON t.id = f.track_id
            WHERE pt.playlist_id = ?
            ORDER BY pt.position ASC, pt.added_at ASC
            """,
            (playlist_id,),
        ).fetchall()
    return [row_to_track(r) for r in rows]


@app.post("/api/playlists/{playlist_id}/tracks")
def add_track_to_playlist(playlist_id: int, payload: PlaylistTrackAction) -> Dict[str, Any]:
    now = datetime.utcnow().isoformat()
    with db_session() as conn:
        max_pos = conn.execute(
            "SELECT COALESCE(MAX(position), 0) AS m FROM playlist_tracks WHERE playlist_id = ?",
            (playlist_id,),
        ).fetchone()["m"]
        conn.execute(
            """
            INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position, added_at)
            VALUES (?, ?, ?, ?)
            """,
            (playlist_id, payload.track_id, max_pos + 1, now),
        )
    return {"added": True, "playlist_id": playlist_id, "track_id": payload.track_id}


@app.delete("/api/playlists/{playlist_id}/tracks/{track_id}")
def remove_track_from_playlist(playlist_id: int, track_id: int) -> Dict[str, Any]:
    with db_session() as conn:
        conn.execute(
            "DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?",
            (playlist_id, track_id),
        )
    return {"removed": True}


# ---------------------------------------------------------------------------
# Online Search, Streaming Proxy & Downloads
# ---------------------------------------------------------------------------


@app.get("/api/online/search", response_model=List[OnlineTrackOut])
async def online_search(
    q: str = Query(..., min_length=1),
    fallback: bool = True,
) -> List[OnlineTrackOut]:
    return await search_all_providers(q, include_fallback=fallback)


@app.get("/api/stream/proxy")
async def stream_proxy(url: str, request: Request, ytdlp: bool = False):
    return await proxy_audio_stream(url, request, is_ytdlp=ytdlp)


@app.post("/api/online/download", response_model=DownloadTaskOut)
async def download_online_track(payload: DownloadRequest) -> DownloadTaskOut:
    return start_download(payload)


@app.get("/api/downloads", response_model=List[DownloadTaskOut])
def get_downloads() -> List[DownloadTaskOut]:
    return list_download_tasks()


@app.get("/api/downloads/{task_id}", response_model=DownloadTaskOut)
def get_download_status(task_id: str) -> DownloadTaskOut:
    task = get_download_task(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Download task not found")
    return task


# ---------------------------------------------------------------------------
# Settings
# ---------------------------------------------------------------------------


@app.get("/api/settings")
def read_settings() -> Dict[str, Any]:
    return get_all_settings()


@app.patch("/api/settings")
def write_settings(payload: SettingsUpdate) -> Dict[str, Any]:
    updates = payload.dict(exclude_unset=True)
    if "download_dir" in updates and updates["download_dir"]:
        p = Path(updates["download_dir"]).expanduser()
        p.mkdir(parents=True, exist_ok=True)
        updates["download_dir"] = str(p.resolve())
        with db_session() as conn:
            conn.execute(
                "INSERT OR IGNORE INTO folders (path, added_at) VALUES (?, ?)",
                (updates["download_dir"], datetime.utcnow().isoformat()),
            )
    return update_settings(updates)


# ---------------------------------------------------------------------------
# Static Frontend Serving (for PyWebView / Production)
# ---------------------------------------------------------------------------

if FRONTEND_DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIST_DIR), html=True), name="frontend")
