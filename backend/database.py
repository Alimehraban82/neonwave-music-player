import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Dict, List, Optional

from backend.config import DB_PATH, DEFAULT_DOWNLOAD_DIR


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def db_session():
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS folders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                path TEXT UNIQUE NOT NULL,
                added_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tracks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                file_path TEXT UNIQUE NOT NULL,
                folder_path TEXT NOT NULL,
                title TEXT NOT NULL,
                artist TEXT NOT NULL,
                album TEXT NOT NULL,
                duration REAL NOT NULL DEFAULT 0.0,
                cover_filename TEXT,
                format TEXT NOT NULL,
                bitrate INTEGER,
                file_size INTEGER NOT NULL DEFAULT 0,
                lyrics TEXT,
                added_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS favorites (
                track_id INTEGER PRIMARY KEY,
                created_at TEXT NOT NULL,
                FOREIGN KEY(track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS playlists (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS playlist_tracks (
                playlist_id INTEGER NOT NULL,
                track_id INTEGER NOT NULL,
                position INTEGER NOT NULL DEFAULT 0,
                added_at TEXT NOT NULL,
                PRIMARY KEY (playlist_id, track_id),
                FOREIGN KEY(playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
                FOREIGN KEY(track_id) REFERENCES tracks(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            """
        )

        defaults = {
            "download_dir": str(DEFAULT_DOWNLOAD_DIR),
            "language": "fa",
            "visualizer_enabled": "true",
            "visualizer_mode": "bars",
            "eq_preset": "flat",
            "eq_bands": json.dumps([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
        }
        for k, v in defaults.items():
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)",
                (k, v),
            )

        # Ensure default download dir is registered as a watched folder
        now = datetime.utcnow().isoformat()
        conn.execute(
            "INSERT OR IGNORE INTO folders (path, added_at) VALUES (?, ?)",
            (str(DEFAULT_DOWNLOAD_DIR), now),
        )


def get_all_settings() -> Dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute("SELECT key, value FROM settings").fetchall()
        raw = {r["key"]: r["value"] for r in rows}
    return {
        "download_dir": raw.get("download_dir", str(DEFAULT_DOWNLOAD_DIR)),
        "language": raw.get("language", "fa"),
        "visualizer_enabled": raw.get("visualizer_enabled", "true") == "true",
        "visualizer_mode": raw.get("visualizer_mode", "bars"),
        "eq_preset": raw.get("eq_preset", "flat"),
        "eq_bands": json.loads(raw.get("eq_bands", "[0,0,0,0,0,0,0,0,0,0]")),
    }


def update_settings(updates: Dict[str, Any]) -> Dict[str, Any]:
    with db_session() as conn:
        for k, v in updates.items():
            if v is None:
                continue
            if isinstance(v, bool):
                val = "true" if v else "false"
            elif isinstance(v, (list, dict)):
                val = json.dumps(v)
            else:
                val = str(v)
            conn.execute(
                "INSERT INTO settings (key, value) VALUES (?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (k, val),
            )
    return get_all_settings()


def row_to_track(row: sqlite3.Row) -> Dict[str, Any]:
    cover_fn = row["cover_filename"]
    return {
        "id": row["id"],
        "file_path": row["file_path"],
        "title": row["title"],
        "artist": row["artist"],
        "album": row["album"],
        "duration": float(row["duration"] or 0.0),
        "cover_url": f"/api/covers/{cover_fn}" if cover_fn else None,
        "format": row["format"],
        "bitrate": row["bitrate"],
        "file_size": int(row["file_size"] or 0),
        "is_favorite": bool(row["is_favorite"]) if "is_favorite" in row.keys() else False,
        "added_at": row["added_at"],
        "lyrics": row["lyrics"],
    }
