import asyncio
import re
import uuid
from pathlib import Path
from typing import Dict, Optional

import httpx

from backend.database import get_all_settings
from backend.models import DownloadRequest, DownloadTaskOut
from backend.services.scanner import upsert_track

try:
    from mutagen.id3 import APIC, ID3, TALB, TIT2, TPE1, ID3NoHeaderError
except ImportError:
    ID3 = None  # type: ignore

try:
    import yt_dlp
except ImportError:
    yt_dlp = None  # type: ignore

_tasks: Dict[str, DownloadTaskOut] = {}


def _sanitize_filename(name: str) -> str:
    cleaned = re.sub(r'[\\/:*?"<>|]+', "_", name).strip()
    return cleaned[:120] or "track"


def get_download_task(task_id: str) -> Optional[DownloadTaskOut]:
    return _tasks.get(task_id)


def list_download_tasks() -> list[DownloadTaskOut]:
    return list(_tasks.values())


async def _embed_id3_tags(
    file_path: Path,
    title: str,
    artist: str,
    album: str,
    cover_url: Optional[str],
) -> None:
    if ID3 is None or file_path.suffix.lower() != ".mp3":
        return

    cover_bytes: Optional[bytes] = None
    cover_mime = "image/jpeg"
    if cover_url and cover_url.startswith(("http://", "https://")):
        try:
            async with httpx.AsyncClient(follow_redirects=True, timeout=15.0) as client:
                resp = await client.get(cover_url)
                if resp.status_code == 200 and resp.content:
                    cover_bytes = resp.content
                    cover_mime = resp.headers.get("content-type", "image/jpeg").split(";")[0]
        except Exception:
            cover_bytes = None

    def _write_tags() -> None:
        try:
            tags = ID3(str(file_path))
        except ID3NoHeaderError:
            tags = ID3()
        tags["TIT2"] = TIT2(encoding=3, text=title)
        tags["TPE1"] = TPE1(encoding=3, text=artist)
        if album:
            tags["TALB"] = TALB(encoding=3, text=album)
        if cover_bytes:
            tags.delall("APIC")
            tags["APIC"] = APIC(
                encoding=3,
                mime=cover_mime,
                type=3,
                desc="Cover",
                data=cover_bytes,
            )
        tags.save(str(file_path), v2_version=3)

    await asyncio.to_thread(_write_tags)


async def _run_download(task_id: str, req: DownloadRequest) -> None:
    task = _tasks[task_id]
    settings = get_all_settings()
    download_dir = Path(settings["download_dir"])
    download_dir.mkdir(parents=True, exist_ok=True)

    safe_name = _sanitize_filename(f"{req.artist} - {req.title}")
    target_path = download_dir / f"{safe_name}.mp3"
    counter = 1
    while target_path.exists():
        target_path = download_dir / f"{safe_name} ({counter}).mp3"
        counter += 1

    try:
        task.status = "downloading"
        if req.is_ytdlp and yt_dlp is not None:
            def _ytdlp_dl() -> str:
                out_tmpl = str(download_dir / f"{safe_name}.%(ext)s")
                ydl_opts = {
                    "format": "bestaudio/best",
                    "outtmpl": out_tmpl,
                    "quiet": True,
                    "no_warnings": True,
                    "postprocessors": [
                        {
                            "key": "FFmpegExtractAudio",
                            "preferredcodec": "mp3",
                            "preferredquality": "320",
                        }
                    ],
                }
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    ydl.download([req.download_url])
                mp3_candidate = download_dir / f"{safe_name}.mp3"
                return str(mp3_candidate)

            final_str = await asyncio.to_thread(_ytdlp_dl)
            target_path = Path(final_str)
            task.progress = 90.0
        else:
            headers = {
                "User-Agent": (
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
                )
            }
            async with httpx.AsyncClient(follow_redirects=True, timeout=60.0) as client:
                async with client.stream("GET", req.download_url, headers=headers) as resp:
                    resp.raise_for_status()
                    total = int(resp.headers.get("content-length") or 0)
                    task.total_bytes = total
                    downloaded = 0
                    with open(target_path, "wb") as f:
                        async for chunk in resp.aiter_bytes(chunk_size=65536):
                            f.write(chunk)
                            downloaded += len(chunk)
                            task.downloaded_bytes = downloaded
                            if total > 0:
                                task.progress = round((downloaded / total) * 90.0, 1)

        task.status = "tagging"
        task.progress = 95.0
        await _embed_id3_tags(
            target_path,
            title=req.title,
            artist=req.artist,
            album=req.album or req.provider,
            cover_url=req.cover_url,
        )

        track = upsert_track(target_path, str(download_dir.resolve()))
        task.file_path = str(target_path)
        task.track_id = track["id"] if track else None
        task.progress = 100.0
        task.status = "completed"
    except Exception as exc:
        task.status = "error"
        task.error = str(exc)


def start_download(req: DownloadRequest) -> DownloadTaskOut:
    task_id = uuid.uuid4().hex[:12]
    task = DownloadTaskOut(
        task_id=task_id,
        title=req.title,
        artist=req.artist,
        status="pending",
        progress=0.0,
        downloaded_bytes=0,
        total_bytes=0,
    )
    _tasks[task_id] = task
    asyncio.create_task(_run_download(task_id, req))
    return task
