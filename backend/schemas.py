"""Pydantic data models & frontend-backend API contract for ColorScene."""

from pydantic import BaseModel, Field


class ColorSwatch(BaseModel):
    """Single representative color extracted from the uploaded scene image."""

    name: str = Field(default="", description="Chinese descriptive color name, e.g. 暖陶红")
    hex: str = Field(..., description="Uppercase hex color code, e.g. #B85D3B")
    rgb: list[int] = Field(..., description="RGB channel values [R, G, B]")
    ratio: float = Field(..., description="Normalized dominance ratio between 0.0 and 1.0")
    percentage: float = Field(..., description="Percentage share (0.0 - 100.0, 1 decimal place)")
    is_light: bool = Field(..., description="Whether dark ink should be used on this color")


class VideoSearchQueries(BaseModel):
    """English search keywords generated for Pexels multi-domain retrieval."""

    fashion: str = Field(..., description="2-4 English keywords for fashion/outfit videos")
    nature: str = Field(..., description="2-4 English keywords for nature/scenery videos")
    design: str = Field(..., description="2-4 English keywords for interior/architecture/graphic design videos")


class AiInsightData(BaseModel):
    """Structured multimodal color aesthetic analysis returned by Volcengine Ark or local fallback."""

    palette_name: str = Field(..., description="4-10 Chinese character poetic palette name")
    palette_name_en: str = Field(..., description="Concise English subtitle for the palette")
    mood_tags: list[str] = Field(..., description="3-5 Chinese atmosphere or emotion tags")
    harmony_type: str = Field(..., description="Chinese color harmony classification")
    aesthetic_summary: str = Field(..., description="80-150 Chinese chars analyzing color hierarchy, lighting, and mood")
    application_tips: str = Field(..., description="60-110 Chinese chars cross-domain pairing advice")
    search_queries: VideoSearchQueries = Field(..., description="Cross-domain English queries for Pexels video search")


class VideoItem(BaseModel):
    """Normalized Pexels video item for frontend playback and attribution."""

    id: int
    url: str
    image: str
    duration: int
    width: int
    height: int
    video_url: str
    quality: str
    author_name: str
    author_url: str


class VideoFeedData(BaseModel):
    """Video feed grouped into fashion, nature, and design domains."""

    fashion: list[VideoItem] = Field(default_factory=list)
    nature: list[VideoItem] = Field(default_factory=list)
    design: list[VideoItem] = Field(default_factory=list)


class SceneAnalysisResponse(BaseModel):
    """Full response returned by POST /api/analyze."""

    palette: list[ColorSwatch]
    palette_source: str = Field(
        default="volcengine-ark",
        description="Color extraction engine: volcengine-ark or local-kmeans",
    )
    insight: AiInsightData
    videos: VideoFeedData
    warnings: list[str] = Field(default_factory=list)


class SceneInsightResponse(BaseModel):
    """Volcengine Ark RGB color extraction & aesthetic critique returned by POST /api/insight."""

    palette: list[ColorSwatch]
    palette_source: str = Field(
        default="volcengine-ark",
        description="Color extraction engine: volcengine-ark or local-kmeans",
    )
    insight: AiInsightData
    warnings: list[str] = Field(default_factory=list)


class VideoSearchResponse(BaseModel):
    """Concurrent multi-domain Pexels video search result returned by POST /api/videos/search."""

    videos: VideoFeedData
    warnings: list[str] = Field(default_factory=list)


class PaletteOnlyResponse(BaseModel):
    """Fast local color-extraction-only response returned by POST /api/palette."""

    palette: list[ColorSwatch]


class HealthResponse(BaseModel):
    """Service configuration & readiness status returned by GET /api/health."""

    status: str
    ai_configured: bool
    pexels_configured: bool
    model: str
