import asyncio
from typing import List, Tuple

from backend.models import OnlineTrackOut
from backend.providers.base import BaseMusicProvider
from backend.providers.iranian_sites import (
    Ganja2MusicProvider,
    MusicDelProvider,
    MusicFaProvider,
    MusicsWebProvider,
    Nex1MusicProvider,
    PopMusicProvider,
    RozMusicProvider,
    UpMusicsProvider,
    clean_search_query,
    normalize_persian_text,
)
from backend.providers.ytdlp_provider import YtDlpProvider

PRIMARY_PROVIDERS: List[BaseMusicProvider] = [
    PopMusicProvider(),
    MusicDelProvider(),
    MusicsWebProvider(),
    RozMusicProvider(),
    UpMusicsProvider(),
    Nex1MusicProvider(),
    MusicFaProvider(),
    Ganja2MusicProvider(),
]

FALLBACK_PROVIDER: BaseMusicProvider = YtDlpProvider()

STOPWORDS = {"از", "به", "با", "در", "و", "the", "a", "an", "of", "in", "on", "feat", "ft"}


async def _run_with_timeout(
    provider: BaseMusicProvider, query: str, limit: int, timeout: float
) -> List[OnlineTrackOut]:
    try:
        return await asyncio.wait_for(provider.search(query, limit=limit), timeout=timeout)
    except Exception:
        return []


def _relevance_score(item: OnlineTrackOut, cleaned_query: str) -> Tuple[float, int]:
    """
    Score how closely a track matches the user's query (Persian & English).
    Returns (token_match_score, is_direct_mp3_bonus).
    """
    q_tokens = [t for t in cleaned_query.split() if t and t not in STOPWORDS]
    if not q_tokens:
        q_tokens = cleaned_query.split()

    haystack = normalize_persian_text(f"{item.title} {item.artist}")
    if not haystack:
        return (0.0, 0)

    matched = sum(1 for tok in q_tokens if tok in haystack)
    ratio = matched / max(1, len(q_tokens))

    # Bonus for exact phrase match
    phrase_bonus = 0.5 if cleaned_query in haystack else 0.0
    # Slight preference for direct 320kbps MP3s when relevance is tied
    direct_bonus = 1 if (not item.is_ytdlp and "320" in item.quality) else 0
    return (ratio + phrase_bonus, direct_bonus)


async def search_all_providers(
    query: str,
    include_fallback: bool = True,
    limit_per_provider: int = 5,
) -> List[OnlineTrackOut]:
    """
    Execute concurrent async search across all Iranian music providers AND yt-dlp
    in parallel, then rank results by relevance to the exact query.
    """
    raw = query.strip()
    if not raw:
        return []

    cleaned = clean_search_query(raw)

    tasks = [
        _run_with_timeout(p, cleaned, limit_per_provider, timeout=8.0)
        for p in PRIMARY_PROVIDERS
    ]
    if include_fallback:
        tasks.append(_run_with_timeout(FALLBACK_PROVIDER, cleaned, 8, timeout=8.0))

    batches = await asyncio.gather(*tasks, return_exceptions=True)

    candidates: List[OnlineTrackOut] = []
    seen_urls = set()
    for batch in batches:
        if isinstance(batch, list):
            for item in batch:
                if item.stream_url not in seen_urls:
                    seen_urls.add(item.stream_url)
                    candidates.append(item)

    if not candidates:
        return []

    scored = [(item, _relevance_score(item, cleaned)) for item in candidates]
    # Keep results that match at least one meaningful token if any matched
    any_matched = any(sc[0] > 0 for _, sc in scored)
    if any_matched:
        scored = [(item, sc) for item, sc in scored if sc[0] > 0]

    scored.sort(key=lambda pair: pair[1], reverse=True)
    return [item for item, _ in scored]
