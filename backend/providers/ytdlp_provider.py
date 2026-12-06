import asyncio
from typing import List

from backend.models import OnlineTrackOut
from backend.providers.base import BaseMusicProvider

try:
    import yt_dlp
except ImportError:
    yt_dlp = None  # type: ignore


class YtDlpProvider(BaseMusicProvider):
    """Fast global fallback provider powered by yt-dlp (flat search + on-demand stream resolution)."""

    name = "ytdlp"
    display_name = "Global (yt-dlp)"
    is_primary = False

    async def search(self, query: str, limit: int = 6) -> List[OnlineTrackOut]:
        if yt_dlp is None:
            return []

        def _search_sync() -> List[OnlineTrackOut]:
            ydl_opts = {
                "quiet": True,
                "no_warnings": True,
                "skip_download": True,
                "extract_flat": "in_playlist",
                "socket_timeout": 5,
                "default_search": f"ytsearch{limit}",
            }
            items: List[OnlineTrackOut] = []
            try:
                with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                    info = ydl.extract_info(query, download=False)
                    entries = info.get("entries", []) if isinstance(info, dict) else []
                    for entry in entries:
                        if not entry:
                            continue
                        vid = entry.get("id") or ""
                        webpage_url = entry.get("url") or entry.get("webpage_url")
                        if webpage_url and not webpage_url.startswith("http"):
                            webpage_url = f"https://www.youtube.com/watch?v={vid}"
                        if not webpage_url:
                            continue
                        thumbs = entry.get("thumbnails") or []
                        cover = entry.get("thumbnail") or (thumbs[-1].get("url") if thumbs else None)
                        items.append(
                            OnlineTrackOut(
                                id=f"ytdlp_{vid}",
                                title=entry.get("title") or query,
                                artist=entry.get("uploader") or entry.get("channel") or "YouTube Audio",
                                album="Global Stream",
                                duration=float(entry.get("duration") or 0.0),
                                cover_url=cover,
                                stream_url=webpage_url,
                                download_url=webpage_url,
                                quality="High (Audio)",
                                provider=self.display_name,
                                source_page=webpage_url,
                                is_ytdlp=True,
                            )
                        )
            except Exception:
                return []
            return items

        return await asyncio.to_thread(_search_sync)


async def resolve_ytdlp_stream_url(webpage_url: str) -> str:
    """Resolve direct audio stream URL on-demand when user clicks Stream on a yt-dlp result."""
    if yt_dlp is None:
        return webpage_url

    def _resolve() -> str:
        ydl_opts = {
            "quiet": True,
            "no_warnings": True,
            "skip_download": True,
            "format": "bestaudio/best",
            "socket_timeout": 8,
        }
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(webpage_url, download=False)
            return info.get("url") or webpage_url

    return await asyncio.to_thread(_resolve)
