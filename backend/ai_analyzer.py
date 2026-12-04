"""Google Gemini multimodal color aesthetic analysis module with deterministic local fallback."""

from __future__ import annotations

import colorsys
import os
from google import genai
from google.genai import types

try:
    from .color_extractor import prepare_image_for_gemini
    from .schemas import AiInsightData, ColorSwatch, VideoSearchQueries
except ImportError:  # pragma: no cover
    from color_extractor import prepare_image_for_gemini
    from schemas import AiInsightData, ColorSwatch, VideoSearchQueries


GEMINI_UNCONFIGURED_WARNING = (
    "当前未配置 GEMINI_API_KEY，已启用本地色彩学引擎生成基础解读；"
    "在 backend/.env 中填入密钥即可激活 Gemini 2.5 Flash 多模态解析。"
)


class AiAnalysisError(RuntimeError):
    """Raised when a configured Gemini API call fails."""


def get_gemini_model_name() -> str:
    return os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"


def is_gemini_configured() -> bool:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    return bool(api_key) and api_key != "your_gemini_api_key_here"


def _describe_hue_en_and_zh(rgb: list[int]) -> tuple[str, str, bool]:
    r, g, b = [c / 255.0 for c in rgb]
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    deg = h * 360.0

    if s < 0.14:
        if v > 0.82:
            return "ivory", "暖白米调", True
        if v < 0.25:
            return "charcoal", "深邃炭黑", False
        return "warm gray", "静谧中性灰", v > 0.55

    if deg < 18 or deg >= 342:
        return "terracotta", "陶土暖红", True
    if deg < 42:
        return "amber", "琥珀橘棕", True
    if deg < 68:
        return "ochre", "暖阳金黄", True
    if deg < 155:
        return "sage green", "鼠尾草绿", False
    if deg < 195:
        return "teal", "青碧海蓝", False
    if deg < 252:
        return "cobalt blue", "地中海蓝", False
    if deg < 300:
        return "indigo", "暮色靛紫", False
    return "rose", "干燥玫瑰", True


def _build_local_color_insight(palette: list[ColorSwatch]) -> AiInsightData:
    """Deterministic HSV color-harmony analyzer used when GEMINI_API_KEY is not configured."""
    primary = palette[0]
    secondary = palette[1] if len(palette) > 1 else primary
    accent = palette[-1]

    primary_en, primary_zh, primary_warm = _describe_hue_en_and_zh(primary.rgb)
    secondary_en, secondary_zh, secondary_warm = _describe_hue_en_and_zh(secondary.rgb)
    accent_en, accent_zh, _ = _describe_hue_en_and_zh(accent.rgb)

    hsv_list = [colorsys.rgb_to_hsv(*(c / 255.0 for c in s.rgb)) for s in palette]
    avg_sat = sum(item[1] for item in hsv_list) / len(hsv_list)
    val_span = max(item[2] for item in hsv_list) - min(item[2] for item in hsv_list)

    hues = [item[0] * 360.0 for item in hsv_list if item[1] >= 0.15]
    if len(hues) >= 2:
        diffs = [abs(a - b) for i, a in enumerate(hues) for b in hues[i + 1 :]]
        max_hue_diff = max(min(d, 360.0 - d) for d in diffs)
    else:
        max_hue_diff = 0.0

    if max_hue_diff >= 115:
        harmony_type = "冷暖互补调"
    elif avg_sat < 0.25:
        harmony_type = "低饱和莫兰迪调"
    elif max_hue_diff <= 45:
        harmony_type = "邻近色顺滑过渡"
    else:
        harmony_type = "自然平衡复色调"

    warm_count = sum(1 for sw in palette if _describe_hue_en_and_zh(sw.rgb)[2])
    if warm_count >= max(2, len(palette) // 2 + 1):
        tone_desc = "整体色相偏暖，带有日光烘托出的温润质感"
        palette_name = f"暖意{primary_zh[:2]}交响"
        palette_name_en = f"Warm {primary_en.title()} Reverie"
        mood_tags = ["日光温润", "松弛高级", "质感叙事", "自然肌理"]
    elif warm_count == 0:
        tone_desc = "整体以冷色调与静谧明度为主轴，呈现清透克制的空气感"
        palette_name = f"静谧{primary_zh[:2]}诗篇"
        palette_name_en = f"Serene {primary_en.title()} Study"
        mood_tags = ["清透克制", "静谧呼吸", "冷调秩序", "极简留白"]
    else:
        tone_desc = "冷暖色块形成恰到好处的视觉张力，既沉稳又富有层次"
        palette_name = f"{primary_zh[:2]}与{secondary_zh[:2]}"
        palette_name_en = f"{primary_en.title()} & {secondary_en.title()} Balance"
        mood_tags = ["冷暖平衡", "层次分明", "高级质感", "光影秩序"]

    sat_desc = "饱和度柔和内敛" if avg_sat < 0.42 else "色彩饱含鲜活生命力"
    contrast_desc = "明暗跨度充足，画面主体边界清晰" if val_span > 0.35 else "明度过渡细腻，氛围柔和统一"

    aesthetic_summary = (
        f"画面以 {primary.hex}（占比 {primary.percentage}%）作为视觉基调，"
        f"辅以 {secondary.hex}（{secondary.percentage}%）构建色彩骨架，并以 {accent.hex} 点亮局部焦点。"
        f"{tone_desc}，{sat_desc}且{contrast_desc}，展现出极具电影感与生活美学的色阶关系。"
    )

    application_tips = (
        f"穿搭建议以 {primary.hex} 与 {secondary.hex} 作为大面积外搭或棉麻面料基底，"
        f"用少量 {accent.hex} 配饰提亮重心；空间或平面设计中可保留 60% 浅中性底色，"
        "结合哑光石材、木质或织物纹理放大该配色的自然呼吸感。"
    )

    search_queries = VideoSearchQueries(
        fashion=f"{primary_en} aesthetic fashion outfit",
        nature=f"{primary_en} landscape scenery",
        design=f"{primary_en} minimalist interior design",
    )

    return AiInsightData(
        palette_name=palette_name,
        palette_name_en=palette_name_en,
        mood_tags=mood_tags,
        harmony_type=harmony_type,
        aesthetic_summary=aesthetic_summary,
        application_tips=application_tips,
        search_queries=search_queries,
    )


async def analyze_scene_colors(
    image_bytes: bytes,
    palette: list[ColorSwatch],
) -> tuple[AiInsightData, str | None]:
    """Analyze the image and extracted palette using Gemini 2.5 Flash or deterministic local fallback."""
    if not is_gemini_configured():
        return _build_local_color_insight(palette), GEMINI_UNCONFIGURED_WARNING

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model_name = get_gemini_model_name()
    jpeg_bytes, mime_type = prepare_image_for_gemini(image_bytes)

    palette_summary = "\n".join(
        f"- {idx + 1}. {swatch.hex} (RGB {swatch.rgb}, 占比 {swatch.percentage}%)"
        for idx, swatch in enumerate(palette)
    )

    prompt = (
        "你是一位兼具色彩心理学、时尚造型与空间/平面设计背景的资深视觉艺术总监。\n"
        "请结合这张场景图片本身的画面内容、光影氛围，以及下方通过 K-Means 聚类提取出的主色卡数据，完成专业且富有美感的色彩解析。\n\n"
        f"提取色卡：\n{palette_summary}\n\n"
        "输出要求：\n"
        "1. palette_name: 4-10 个中文字符的诗意色卡名称。\n"
        "2. palette_name_en: 简短优雅的英文副标题（2-5 个单词）。\n"
        "3. mood_tags: 3-5 个简短中文情绪氛围标签（每个 2-5 字）。\n"
        "4. harmony_type: 色彩和谐类型（如：冷暖互补调、低饱和大地调、邻近色过渡、明暗对比调）。\n"
        "5. aesthetic_summary: 80-150 字中文美学解读，说明主辅色占比层级、光线质感与情绪氛围。\n"
        "6. application_tips: 60-110 字中文跨领域搭配建议，涵盖时尚穿搭、空间软装或平面视觉配色比例。\n"
        "7. search_queries: 生成用于 Pexels 视频检索的 3 组英文关键词（每组 2-4 个英文词，简洁精准，不要包含 # 号或 HEX 代码）：\n"
        "   - fashion: 匹配该色调与氛围的时尚穿搭/街拍/面料视频关键词\n"
        "   - nature: 匹配该色调与光影的自然风光/地貌视频关键词\n"
        "   - design: 匹配该色调的空间建筑/室内陈设/平面艺术设计视频关键词\n"
    )

    try:
        async with genai.Client(api_key=api_key).aio as aclient:
            response = await aclient.models.generate_content(
                model=model_name,
                contents=[
                    types.Part.from_bytes(data=jpeg_bytes, mime_type=mime_type),
                    prompt,
                ],
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=AiInsightData,
                    temperature=0.4,
                ),
            )
    except Exception as exc:
        raise AiAnalysisError("Gemini 多模态色彩解析服务暂时不可用，请检查 GEMINI_API_KEY 或网络连接。") from exc

    parsed = getattr(response, "parsed", None)
    if isinstance(parsed, AiInsightData):
        return parsed, None
    if isinstance(parsed, dict):
        return AiInsightData.model_validate(parsed), None

    raw_text = getattr(response, "text", None)
    if raw_text:
        try:
            return AiInsightData.model_validate_json(raw_text), None
        except Exception as exc:
            raise AiAnalysisError("Gemini 返回的结构化数据格式解析失败，请稍后重试。") from exc

    raise AiAnalysisError("Gemini 未返回有效的分析结果，请稍后重试。")
