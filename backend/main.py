"""FastAPI entrypoint and CORS setup for ColorScene backend."""

from __future__ import annotations

import asyncio
from pathlib import Path
import sys

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

load_dotenv(BACKEND_DIR / ".env")

from ai_analyzer import (  # noqa: E402
    AiAnalysisError,
    analyze_scene_colors,
    get_gemini_model_name,
    is_gemini_configured,
)
from color_extractor import InvalidImageError, extract_palette  # noqa: E402
from schemas import HealthResponse, PaletteOnlyResponse, SceneAnalysisResponse  # noqa: E402
from video_searcher import is_pexels_configured, search_all_domain_videos  # noqa: E402


MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB

app = FastAPI(
    title="ColorScene API",
    description="场景色卡提取、AI 色彩美学解读与跨领域高清视频灵感匹配服务",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def _read_validated_image_bytes(file: UploadFile) -> bytes:
    if file.content_type and not (
        file.content_type.startswith("image/") or file.content_type == "application/octet-stream"
    ):
        raise HTTPException(status_code=400, detail="仅支持上传图片文件（JPG、PNG、WebP 等）。")

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="上传的图片为空，请重新选择图片。")
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="图片体积超过 15MB 上限，请压缩后再试。")
    return image_bytes


@app.get("/api/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        gemini_configured=is_gemini_configured(),
        pexels_configured=is_pexels_configured(),
        model=get_gemini_model_name(),
    )


@app.post("/api/palette", response_model=PaletteOnlyResponse)
async def extract_palette_endpoint(
    file: UploadFile = File(...),
    n_colors: int = Query(5, ge=3, le=8),
) -> PaletteOnlyResponse:
    image_bytes = await _read_validated_image_bytes(file)
    try:
        palette = await asyncio.to_thread(extract_palette, image_bytes, n_colors)
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return PaletteOnlyResponse(palette=palette)


@app.post("/api/analyze", response_model=SceneAnalysisResponse)
async def analyze_scene_endpoint(
    file: UploadFile = File(...),
    n_colors: int = Query(5, ge=3, le=8),
) -> SceneAnalysisResponse:
    image_bytes = await _read_validated_image_bytes(file)

    try:
        palette = await asyncio.to_thread(extract_palette, image_bytes, n_colors)
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    try:
        insight, ai_warning = await analyze_scene_colors(image_bytes, palette)
    except AiAnalysisError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    videos, video_warning = await search_all_domain_videos(insight.search_queries, per_page=6)

    warnings = [w for w in (ai_warning, video_warning) if w]
    return SceneAnalysisResponse(
        palette=palette,
        insight=insight,
        videos=videos,
        warnings=warnings,
    )
