import hashlib
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from backend.config import COVERS_DIR, SUPPORTED_AUDIO_EXTENSIONS
from backend.database import db_session, row_to_track

try:
    import mutagen
    from mutagen.flac import FLAC
    from mutagen.id3 import ID3
    from mutagen.mp3 import MP3
    from mutagen.mp4 import MP4
    from mutagen.oggvorbis import OggVorbis
except ImportError:
    mutagen = None  # type: ignore


def _save_cover_bytes(data: bytes, mime: str = "image/jpeg") -> Optional[str]:
    if not data:
        return None
    ext = ".png" if "png" in mime.lower() else ".jpg"
    digest = hashlib.md5(data).hexdigest()
    filename = f"{digest}{ext}"
    target = COVERS_DIR / filename
    if not target.exists():
        target.write_bytes(data)
    return filename


def extract_metadata(file_path: Path) -> Dict[str, Any]:
    """Extract audio metadata, duration, bitrate, lyrics, and embedded cover using mutagen."""
    stem = file_path.stem
    default_title = stem
    default_artist = "Unknown Artist"
    if " - " in stem:
        parts = stem.split(" - ", 1)
        default_artist = parts[0].strip() or default_artist
        default_title = parts[1].strip() or default_title

    meta: Dict[str, Any] = {
        "title": default_title,
        "artist": default_artist,
        "album": "Unknown Album",
        "duration": 0.0,
        "bitrate": None,
        "cover_filename": None,
        "lyrics": None,
        "format": file_path.suffix.lstrip(".").upper() or "AUDIO",
        "file_size": file_path.stat().st_size if file_path.exists() else 0,
    }

    if mutagen is None:
        return meta

    try:
        audio = mutagen.File(str(file_path), easy=False)
        if audio is None:
            return meta

        if hasattr(audio, "info") and audio.info:
            meta["duration"] = float(getattr(audio.info, "length", 0.0) or 0.0)
            br = getattr(audio.info, "bitrate", None)
            if br:
                meta["bitrate"] = int(br // 1000) if br > 1000 else int(br)

        # Easy tags for title/artist/album
        easy = mutagen.File(str(file_path), easy=True)
        if easy and easy.tags:
            if "title" in easy.tags and easy.tags["title"]:
                meta["title"] = str(easy.tags["title"][0]).strip() or meta["title"]
            if "artist" in easy.tags and easy.tags["artist"]:
                meta["artist"] = str(easy.tags["artist"][0]).strip() or meta["artist"]
            if "album" in easy.tags and easy.tags["album"]:
                meta["album"] = str(easy.tags["album"][0]).strip() or meta["album"]

        # Cover art & lyrics extraction by container
        ext = file_path.suffix.lower()
        if ext == ".mp3" and hasattr(audio, "tags") and isinstance(audio.tags, ID3):
            for key, frame in audio.tags.items():
                if key.startswith("APIC") and hasattr(frame, "data"):
                    meta["cover_filename"] = _save_cover_bytes(
                        frame.data, getattr(frame, "mime", "image/jpeg")
                    )
                    break
            for key, frame in audio.tags.items():
                if key.startswith("USLT") and hasattr(frame, "text"):
                    meta["lyrics"] = str(frame.text)
                    break

        elif ext == ".flac" and isinstance(audio, FLAC):
            if audio.pictures:
                pic = audio.pictures[0]
                meta["cover_filename"] = _save_cover_bytes(pic.data, pic.mime)
            if audio.tags and "lyrics" in audio.tags:
                meta["lyrics"] = "\n".join(audio.tags["lyrics"])

        elif ext == ".m4a" and isinstance(audio, MP4) and audio.tags:
            if "covr" in audio.tags and audio.tags["covr"]:
                cov = audio.tags["covr"][0]
                mime = "image/png" if getattr(cov, "imageformat", 0) == 14 else "image/jpeg"
                meta["cover_filename"] = _save_cover_bytes(bytes(cov), mime)
            if "\xa9lyr" in audio.tags and audio.tags["\xa9lyr"]:
                meta["lyrics"] = str(audio.tags["\xa9lyr"][0])

        elif ext == ".ogg" and isinstance(audio, OggVorbis) and audio.tags:
            if "lyrics" in audio.tags:
                meta["lyrics"] = "\n".join(audio.tags["lyrics"])

    except Exception:
        pass

    return meta


def upsert_track(file_path: Path, folder_path: str) -> Optional[Dict[str, Any]]:
    if not file_path.exists() or file_path.suffix.lower() not in SUPPORTED_AUDIO_EXTENSIONS:
        return None
    meta = extract_metadata(file_path)
    now = datetime.utcnow().isoformat()
    resolved = str(file_path.resolve())

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO tracks (
                file_path, folder_path, title, artist, album,
                duration, cover_filename, format, bitrate, file_size, lyrics, added_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(file_path) DO UPDATE SET
                folder_path = excluded.folder_path,
                title = excluded.title,
                artist = excluded.artist,
                album = excluded.album,
                duration = excluded.duration,
                cover_filename = COALESCE(excluded.cover_filename, tracks.cover_filename),
                format = excluded.format,
                bitrate = excluded.bitrate,
                file_size = excluded.file_size,
                lyrics = COALESCE(excluded.lyrics, tracks.lyrics)
            """,
            (
                resolved,
                folder_path,
                meta["title"],
                meta["artist"],
                meta["album"],
                meta["duration"],
                meta["cover_filename"],
                meta["format"],
                meta["bitrate"],
                meta["file_size"],
                meta["lyrics"],
                now,
            ),
        )
        row = conn.execute(
            """
            SELECT t.*, CASE WHEN f.track_id IS NOT NULL THEN 1 ELSE 0 END AS is_favorite
            FROM tracks t
            LEFT JOIN favorites f ON t.id = f.track_id
            WHERE t.file_path = ?
            """,
            (resolved,),
        ).fetchone()
        return row_to_track(row) if row else None


def scan_folder(folder_path: str) -> Tuple[int, int]:
    """Scan a folder recursively for supported audio files. Returns (added_or_updated, removed)."""
    root = Path(folder_path)
    if not root.exists() or not root.is_dir():
        return (0, 0)

    found_paths = set()
    processed = 0
    for dirpath, _, filenames in os.walk(root):
        for fname in filenames:
            fpath = Path(dirpath) / fname
            if fpath.suffix.lower() in SUPPORTED_AUDIO_EXTENSIONS:
                resolved = str(fpath.resolve())
                found_paths.add(resolved)
                if upsert_track(fpath, str(root.resolve())):
                    processed += 1

    # Remove stale entries belonging to this folder
    removed = 0
    with db_session() as conn:
        existing = conn.execute(
            "SELECT id, file_path FROM tracks WHERE folder_path = ?",
            (str(root.resolve()),),
        ).fetchall()
        for row in existing:
            if row["file_path"] not in found_paths:
                conn.execute("DELETE FROM tracks WHERE id = ?", (row["id"],))
                removed += 1

    return (processed, removed)


def scan_all_folders() -> Dict[str, int]:
    with db_session() as conn:
        folders = conn.execute("SELECT path FROM folders").fetchall()
    total_processed = 0
    total_removed = 0
    for f in folders:
        p, r = scan_folder(f["path"])
        total_processed += p
        total_removed += r
    return {"processed": total_processed, "removed": total_removed}
