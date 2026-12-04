"""Pexels multi-domain video concurrent retrieval module."""

from __future__ import annotations

import asyncio
import os
import httpx

try:
    from .schemas import VideoFeedData, VideoItem, VideoSearchQueries
except ImportError:  # pragma: no cover
    from schemas import VideoFeedData, VideoItem, VideoSearchQueries


PEXELS_VIDEOS_SEARCH_URL = "https://api.pexels.com/videos/search"

PEXELS_UNCONFIGURED_WARNING = (
    "当前未配置 PEXELS_API_KEY，暂未拉取联网视频；"
    "在 backend/.env 中配置密钥后即可加载时尚、风光与设计高清视频流。"
)


def is_pexels_configured() -> bool:
    api_key = os.getenv("PEXELS_API_KEY", "").strip()
    return bool(api_key) and api_key != "your_pexels_api_key_here"


def _select_best_video_file(video_files: list[dict]) -> dict | None:
    """Pick a smooth mobile-friendly HD MP4 stream, avoiding oversized 4K stalls when HD exists."""
    mp4_files = [
        vf
        for vf in video_files
        if vf.get("link") and vf.get("file_type") == "video/mp4"
    ]
    if not mp4_files:
        mp4_files = [vf for vf in video_files if vf.get("link")]
    if not mp4_files:
        return None

    hd_balanced = [
        vf
        for vf in mp4_files
        if vf.get("quality") == "hd" and 720 <= (vf.get("width") or 0) <= 1920
    ]
    if hd_balanced:
        return sorted(hd_balanced, key=lambda x: x.get("width") or 0, reverse=True)[0]

    hd_any = [vf for vf in mp4_files if vf.get("quality") == "hd"]
    if hd_any:
        return sorted(hd_any, key=lambda x: x.get("width") or 0)[0]

    sd_files = [vf for vf in mp4_files if vf.get("quality") == "sd"]
    if sd_files:
        return sorted(sd_files, key=lambda x: x.get("width") or 0, reverse=True)[0]

    return mp4_files[0]


def _parse_pexels_videos(payload: dict) -> list[VideoItem]:
    items: list[VideoItem] = []
    for raw in payload.get("videos", []):
        best_file = _select_best_video_file(raw.get("video_files") or [])
        if not best_file:
            continue

        user_info = raw.get("user") or {}
        pictures = raw.get("video_pictures") or []
        poster = raw.get("image") or (pictures[0].get("picture") if pictures else "")

        items.append(
            VideoItem(
                id=int(raw["id"]),
                url=str(raw.get("url") or "https://www.pexels.com"),
                image=str(poster or ""),
                duration=int(raw.get("duration") or 0),
                width=int(best_file.get("width") or raw.get("width") or 0),
                height=int(best_file.get("height") or raw.get("height") or 0),
                video_url=str(best_file["link"]),
                quality=str(best_file.get("quality") or "hd"),
                author_name=str(user_info.get("name") or "Pexels Creator"),
                author_url=str(user_info.get("url") or "https://www.pexels.com"),
            )
        )
    return items


async def _fetch_domain_videos(
    client: httpx.AsyncClient,
    query: str,
    fallback_domain: str,
    per_page: int = 6,
) -> list[VideoItem]:
    clean_query = " ".join((query or "").split()) or fallback_domain

    async def _request(search_q: str) -> list[VideoItem]:
        resp = await client.get(
            PEXELS_VIDEOS_SEARCH_URL,
            params={"query": search_q, "per_page": per_page},
        )
        resp.raise_for_status()
        return _parse_pexels_videos(resp.json())

    videos = await _request(clean_query)
    if not videos:
        tokens = clean_query.split()
        broader = f"{tokens[0]} {fallback_domain}" if tokens else fallback_domain
        if broader.lower() != clean_query.lower():
            videos = await _request(broader)

    return videos


async def search_all_domain_videos(
    queries: VideoSearchQueries,
    per_page: int = 6,
) -> tuple[VideoFeedData, str | None]:
    """Concurrently search Pexels videos across fashion, nature, and design domains."""
    if not is_pexels_configured():
        return VideoFeedData(), PEXELS_UNCONFIGURED_WARNING

    api_key = os.getenv("PEXELS_API_KEY", "").strip()
    headers = {"Authorization": api_key}

    try:
        async with httpx.AsyncClient(
            headers=headers,
            timeout=12.0,
            follow_redirects=True,
        ) as client:
            results = await asyncio.gather(
                _fetch_domain_videos(client, queries.fashion, "fashion", per_page=per_page),
                _fetch_domain_videos(client, queries.nature, "nature", per_page=per_page),
                _fetch_domain_videos(client, queries.design, "interior design", per_page=per_page),
                return_exceptions=True,
            )
    except Exception:
        return VideoFeedData(), "Pexels 视频检索网络连接超时，请稍后重试。"

    domain_keys = ("fashion", "nature", "design")
    parsed_domains: dict[str, list[VideoItem]] = {}
    failed_domains: list[str] = []

    for key, res in zip(domain_keys, results):
        if isinstance(res, Exception):
            parsed_domains[key] = []
            failed_domains.append(key)
        else:
            parsed_domains[key] = res

    warning: str | None = None
    if len(failed_domains) == len(domain_keys):
        warning = "Pexels 视频检索请求失败，请确认 PEXELS_API_KEY 是否有效且未超出配额。"
    elif failed_domains:
        warning = f"部分视频分类（{', '.join(failed_domains)}）拉取失败，其余分类已正常加载。"

    return (
        VideoFeedData(
            fashion=parsed_domains["fashion"],
            nature=parsed_domains["nature"],
            design=parsed_domains["design"],
        ),
        warning,
    )
