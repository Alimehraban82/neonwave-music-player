import asyncio
import hashlib
import re
from typing import List, Optional, Tuple
from urllib.parse import quote_plus, urljoin

import httpx
from bs4 import BeautifulSoup

from backend.models import OnlineTrackOut
from backend.providers.base import BaseMusicProvider

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7",
}

MP3_REGEX = re.compile(r'https?://[^\s"\'<>]+\.mp3(?:\?[^\s"\'<>]*)?', re.IGNORECASE)

NOISE_WORDS = {
    "دانلود",
    "آهنگ",
    "اهنگ",
    "موزیک",
    "موزيك",
    "جدید",
    "جديد",
    "ترانه",
    "متن",
    "کیفیت",
    "با",
    "mp3",
    "320",
    "128",
    "song",
    "music",
    "download",
    "audio",
}


def normalize_persian_text(text: str) -> str:
    text = text.replace("ي", "ی").replace("ك", "ک").replace("\u200c", " ")
    text = re.sub(r"[^\w\s\u0600-\u06FF]", " ", text)
    return re.sub(r"\s+", " ", text).strip().lower()


def clean_search_query(query: str) -> str:
    norm = normalize_persian_text(query)
    tokens = [t for t in norm.split() if t not in NOISE_WORDS]
    return " ".join(tokens) if tokens else query.strip()


def _make_id(provider: str, url: str) -> str:
    return f"{provider}_{hashlib.md5(url.encode('utf-8')).hexdigest()[:12]}"


def _split_persian_title(raw: str) -> Tuple[str, str]:
    """Extract (artist, title) from common Persian music post titles."""
    cleaned = re.sub(r"^(دانلود آهنگ جدید|دانلود آهنگ|آهنگ جدید|دانلود)\s*", "", raw).strip()
    cleaned = re.sub(r"\s*(با کیفیت.*|به همراه متن.*|\|\s*.*)$", "", cleaned).strip()
    for sep in (" به نام ", " - ", " – ", " — "):
        if sep in cleaned:
            parts = cleaned.split(sep, 1)
            return parts[0].strip() or "Unknown Artist", parts[1].strip() or cleaned
    return "Persian Music", cleaned or raw


def _pick_mp3_links(soup: BeautifulSoup, html_text: str, base_url: str) -> Tuple[Optional[str], str]:
    """Find best quality direct .mp3 link (prefer 320kbps, fallback 128kbps)."""
    links_320: List[str] = []
    links_128: List[str] = []
    links_other: List[str] = []

    for a in soup.find_all("a", href=True):
        href = urljoin(base_url, a["href"].strip())
        lower = href.lower()
        if ".mp3" not in lower:
            continue
        text = (a.get_text(" ", strip=True) or "").lower()
        if "320" in lower or "320" in text:
            links_320.append(href)
        elif "128" in lower or "128" in text:
            links_128.append(href)
        else:
            links_other.append(href)

    for src in soup.select("audio source[src], audio[src], [data-src], [data-url]"):
        raw = src.get("src") or src.get("data-src") or src.get("data-url") or ""
        s_url = urljoin(base_url, raw.strip())
        if ".mp3" in s_url.lower():
            links_other.append(s_url)

    for match in MP3_REGEX.findall(html_text):
        lower = match.lower()
        if "320" in lower:
            links_320.append(match)
        elif "128" in lower:
            links_128.append(match)
        else:
            links_other.append(match)

    if links_320:
        return links_320[0], "320kbps"
    if links_other:
        return links_other[0], "320kbps"
    if links_128:
        return links_128[0], "128kbps"
    return None, "128kbps"


class WordPressMusicScraper(BaseMusicProvider):
    """Reusable resilient async scraper for WordPress-based Iranian music archives."""

    base_url: str = ""
    search_path: str = "/?s={query}"
    post_selector: str = "article, .post, .posts, .entry, .music-box"

    async def _fetch_track_detail(
        self, client: httpx.AsyncClient, post_url: str, fallback_title: str, fallback_cover: Optional[str]
    ) -> Optional[OnlineTrackOut]:
        try:
            resp = await client.get(post_url, headers=HEADERS, timeout=6.0)
            if resp.status_code != 200:
                return None
            soup = BeautifulSoup(resp.text, "html.parser")
            mp3_url, quality = _pick_mp3_links(soup, resp.text, self.base_url)
            if not mp3_url:
                return None

            h1 = soup.find("h1")
            raw_title = h1.get_text(" ", strip=True) if h1 else fallback_title
            artist, title = _split_persian_title(raw_title)

            cover = fallback_cover
            og_img = soup.find("meta", property="og:image")
            if og_img and og_img.get("content"):
                cover = urljoin(self.base_url, og_img["content"].strip())

            return OnlineTrackOut(
                id=_make_id(self.name, mp3_url),
                title=title,
                artist=artist,
                album=self.display_name,
                duration=0.0,
                cover_url=cover,
                stream_url=mp3_url,
                download_url=mp3_url,
                quality=quality,
                provider=self.display_name,
                source_page=post_url,
                is_ytdlp=False,
            )
        except Exception:
            return None

    async def search(self, query: str, limit: int = 5) -> List[OnlineTrackOut]:
        cleaned_query = clean_search_query(query)
        search_url = urljoin(self.base_url, self.search_path.format(query=quote_plus(cleaned_query)))
        candidates: List[Tuple[str, str, Optional[str]]] = []
        seen_posts = set()

        try:
            async with httpx.AsyncClient(
                follow_redirects=True,
                timeout=httpx.Timeout(6.0, connect=4.0),
                verify=False,
            ) as client:
                resp = await client.get(search_url, headers=HEADERS)
                if resp.status_code != 200:
                    return []
                soup = BeautifulSoup(resp.text, "html.parser")

                for art in soup.select(self.post_selector):
                    link_el = art.select_one(
                        "h2 a, h1 a, h3 a, .title a, .post-title a, .entry-title a, a[rel='bookmark'], a[href]"
                    )
                    if not link_el or not link_el.get("href"):
                        continue
                    post_url = urljoin(self.base_url, link_el["href"].strip())
                    if post_url in seen_posts or not post_url.startswith(self.base_url):
                        continue
                    seen_posts.add(post_url)
                    raw_title = link_el.get_text(" ", strip=True) or art.get_text(" ", strip=True)[:80]
                    img_el = art.find("img")
                    cover = None
                    if img_el:
                        src = img_el.get("data-src") or img_el.get("data-lazy-src") or img_el.get("src")
                        if src and not src.startswith("data:"):
                            cover = urljoin(self.base_url, src.strip())
                    candidates.append((post_url, raw_title, cover))
                    if len(candidates) >= limit:
                        break

                if not candidates:
                    return []

                tasks = [
                    self._fetch_track_detail(client, u, t, c)
                    for u, t, c in candidates
                ]
                results = await asyncio.gather(*tasks, return_exceptions=True)
                return [r for r in results if isinstance(r, OnlineTrackOut)]
        except Exception:
            return []


class PopMusicProvider(WordPressMusicScraper):
    name = "popmusic"
    display_name = "Pop-Music"
    base_url = "https://pop-music.ir"


class MusicDelProvider(WordPressMusicScraper):
    name = "musicdel"
    display_name = "MusicDel"
    base_url = "https://musicdel.ir"


class MusicsWebProvider(WordPressMusicScraper):
    name = "musicsweb"
    display_name = "MusicsWeb"
    base_url = "https://musicsweb.ir"


class RozMusicProvider(WordPressMusicScraper):
    name = "rozmusic"
    display_name = "RozMusic"
    base_url = "https://rozmusic.com"


class UpMusicsProvider(WordPressMusicScraper):
    name = "upmusics"
    display_name = "UpMusics"
    base_url = "https://upmusics.com"


class Nex1MusicProvider(WordPressMusicScraper):
    name = "nex1music"
    display_name = "Nex1Music"
    base_url = "https://nex1music.ir"


class MusicFaProvider(WordPressMusicScraper):
    name = "musicfa"
    display_name = "Music-FA"
    base_url = "https://music-fa.com"


class Ganja2MusicProvider(WordPressMusicScraper):
    name = "ganja2music"
    display_name = "Ganja2Music"
    base_url = "https://ganja2music.com"
