from typing import AsyncIterator, Dict, Optional
import httpx
from fastapi import HTTPException, Request
from fastapi.responses import StreamingResponse

from backend.providers.ytdlp_provider import resolve_ytdlp_stream_url

BROWSER_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "*/*",
}


async def proxy_audio_stream(url: str, request: Request, is_ytdlp: bool = False) -> StreamingResponse:
    """
    CORS-bypassing streaming audio proxy with HTTP Range support (206 Partial Content)
    so HTML5 <audio crossOrigin="anonymous"> can seek and drive Web Audio API visualizers.
    """
    if not url or not url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Invalid stream URL")

    target_url = url
    if is_ytdlp:
        try:
            target_url = await resolve_ytdlp_stream_url(url)
        except Exception as exc:
            raise HTTPException(status_code=502, detail=f"Failed to resolve stream: {exc}")

    req_headers: Dict[str, str] = dict(BROWSER_HEADERS)
    range_header: Optional[str] = request.headers.get("range")
    if range_header:
        req_headers["Range"] = range_header

    client = httpx.AsyncClient(
        follow_redirects=True,
        timeout=httpx.Timeout(30.0, read=60.0),
        verify=False,
    )
    try:
        upstream_req = client.build_request("GET", target_url, headers=req_headers)
        upstream_resp = await client.send(upstream_req, stream=True)
    except Exception as exc:
        await client.aclose()
        raise HTTPException(status_code=502, detail=f"Stream upstream error: {exc}")

    if upstream_resp.status_code >= 400:
        status = upstream_resp.status_code
        await upstream_resp.aclose()
        await client.aclose()
        raise HTTPException(status_code=status, detail="Upstream audio stream unavailable")

    resp_headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Range, Content-Type",
        "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges",
        "Accept-Ranges": upstream_resp.headers.get("accept-ranges", "bytes"),
        "Cache-Control": "no-cache",
    }
    for h in ("content-length", "content-range", "content-type"):
        if h in upstream_resp.headers:
            resp_headers[h.title()] = upstream_resp.headers[h]

    media_type = upstream_resp.headers.get("content-type", "audio/mpeg")

    async def iter_bytes() -> AsyncIterator[bytes]:
        try:
            async for chunk in upstream_resp.aiter_bytes(chunk_size=65536):
                yield chunk
        finally:
            await upstream_resp.aclose()
            await client.aclose()

    return StreamingResponse(
        iter_bytes(),
        status_code=upstream_resp.status_code,
        headers=resp_headers,
        media_type=media_type,
    )
