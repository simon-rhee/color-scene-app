"""火山引擎方舟 (Volcengine Ark) 多模态色卡提取与美学分析模块，带本地降级。"""

from __future__ import annotations

import asyncio
import base64
import colorsys
import json
import os
import re

import httpx

try:
    from .color_extractor import extract_palette, normalize_ai_palette, prepare_image_for_ai
    from .schemas import AiInsightData, ColorSwatch, VideoSearchQueries
except ImportError:  # pragma: no cover
    from color_extractor import extract_palette, normalize_ai_palette, prepare_image_for_ai
    from schemas import AiInsightData, ColorSwatch, VideoSearchQueries


DEFAULT_ARK_BASE_URL = "https://ark.cn-beijing.volces.com/api/v3"
DEFAULT_ARK_MODEL = "doubao-seed-evolving"

AI_UNCONFIGURED_WARNING = (
    "当前未配置 ARK_API_KEY，已启用本地 K-Means 色彩引擎作为离线降级；"
    "在 backend/.env 中填入密钥即可由火山方舟直接识别场景色值并生成 RGB 色卡。"
)


class AiAnalysisError(RuntimeError):
    """Raised when a configured Ark API call fails."""


def get_ai_model_name() -> str:
    return os.getenv("ARK_MODEL", DEFAULT_ARK_MODEL).strip() or DEFAULT_ARK_MODEL


def _get_responses_url() -> str:
    base = os.getenv("ARK_BASE_URL", DEFAULT_ARK_BASE_URL).strip().rstrip("/")
    return f"{base or DEFAULT_ARK_BASE_URL}/responses"


def is_ai_configured() -> bool:
    api_key = os.getenv("ARK_API_KEY", "").strip()
    return bool(api_key) and api_key != "your_ark_api_key_here"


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
    """Deterministic HSV color-harmony analyzer used when ARK_API_KEY is not configured."""
    primary = palette[0]
    secondary = palette[1] if len(palette) > 1 else primary
    accent = palette[-1]

    primary_en, primary_zh, _ = _describe_hue_en_and_zh(primary.rgb)
    secondary_en, secondary_zh, _ = _describe_hue_en_and_zh(secondary.rgb)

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


def _extract_output_text(payload: dict) -> str:
    """Pull the assistant text out of an Ark /responses payload."""
    direct = payload.get("output_text")
    if isinstance(direct, str) and direct.strip():
        return direct

    chunks: list[str] = []
    for item in payload.get("output") or []:
        if not isinstance(item, dict) or item.get("type") != "message":
            continue
        for part in item.get("content") or []:
            if isinstance(part, dict) and part.get("type") in ("output_text", "text"):
                text = part.get("text")
                if isinstance(text, str):
                    chunks.append(text)
    return "".join(chunks)


def _parse_json_object(raw_text: str) -> dict:
    text = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.DOTALL)
    if fenced:
        text = fenced.group(1).strip()
    if not text.startswith("{"):
        start, end = text.find("{"), text.rfind("}")
        if start != -1 and end > start:
            text = text[start : end + 1]
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("Expected JSON object from Ark")
    return data


def _build_prompt(n_colors: int) -> str:
    return (
        "你是一位兼具色彩心理学、专业平面调色、时尚造型与空间设计背景的视觉艺术总监。\n"
        f"请直接观察这张场景图片，从审美与视觉层次角度精准提取 {n_colors} 个最具代表性的核心色值"
        "（既包含大面积基底主色，也不要遗漏画面中起点睛作用的关键视觉焦点色），并完成色彩美学解析。\n\n"
        "请只输出一个标准 JSON 对象（不要 Markdown 代码块、不要任何额外说明），字段结构如下：\n"
        "{\n"
        f'  "colors": [\n'
        "    {\n"
        '      "name": "2-5 字中文色彩名称（如：暖陶壁色、橄榄叶灰绿、钴蓝釉色）",\n'
        '      "rgb": [196, 134, 102],\n'
        '      "hex": "#C48666",\n'
        '      "percentage": 36.0\n'
        "    }\n"
        "  ],\n"
        '  "palette_name": "4-10 个中文字符的诗意色卡名称",\n'
        '  "palette_name_en": "2-5 个单词的英文副标题",\n'
        '  "mood_tags": ["3-5 个 2-5 字的中文情绪氛围标签"],\n'
        '  "harmony_type": "色彩和谐类型，如 冷暖互补调、低饱和大地调、邻近色过渡",\n'
        '  "aesthetic_summary": "80-150 字中文美学解读：结合你提取出的色值分析主辅色层级、光线质感与情绪氛围",\n'
        '  "application_tips": "60-110 字中文跨领域搭配建议：时尚穿搭、空间软装或平面配色比例",\n'
        '  "search_queries": {\n'
        '    "fashion": "2-4 个英文词，匹配该色调的时尚穿搭视频关键词",\n'
        '    "nature": "2-4 个英文词，匹配该色调的自然风光视频关键词",\n'
        '    "design": "2-4 个英文词，匹配该色调的空间/室内/平面设计视频关键词"\n'
        "  }\n"
        "}\n"
        f"要求：colors 数组必须包含 {n_colors} 个元素，按视觉占比从高到低排列，rgb 为 0-255 整数数组且与 hex 完全一致，percentage 总和为 100；search_queries 中不要包含 # 号或 HEX 代码。"
    )


async def analyze_scene_colors(
    image_bytes: bytes,
    n_colors: int = 5,
) -> tuple[list[ColorSwatch], AiInsightData, str, str | None]:
    """Extract RGB color swatches and aesthetic critique directly via Volcengine Ark (with local fallback)."""
    jpeg_bytes, mime_type = await asyncio.to_thread(prepare_image_for_ai, image_bytes)

    if not is_ai_configured():
        palette = await asyncio.to_thread(extract_palette, image_bytes, n_colors)
        for sw in palette:
            _, zh_name, _ = _describe_hue_en_and_zh(sw.rgb)
            sw.name = zh_name
        return palette, _build_local_color_insight(palette), "local-kmeans", AI_UNCONFIGURED_WARNING

    api_key = os.getenv("ARK_API_KEY", "").strip()
    data_url = f"data:{mime_type};base64,{base64.b64encode(jpeg_bytes).decode('ascii')}"

    body = {
        "model": get_ai_model_name(),
        "input": [
            {
                "role": "user",
                "content": [
                    {"type": "input_image", "image_url": data_url},
                    {"type": "input_text", "text": _build_prompt(n_colors)},
                ],
            }
        ],
    }

    try:
        async with httpx.AsyncClient(timeout=120.0) as client:
            resp = await client.post(
                _get_responses_url(),
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json=body,
            )
            resp.raise_for_status()
            payload = resp.json()
    except Exception as exc:
        raise AiAnalysisError(
            "火山引擎多模态色彩解析服务暂时不可用，请检查 ARK_API_KEY、模型名称或网络连接。"
        ) from exc

    raw_text = _extract_output_text(payload)
    if not raw_text:
        raise AiAnalysisError("火山引擎未返回有效的分析结果，请稍后重试。")

    try:
        data = _parse_json_object(raw_text)
        raw_colors = data.get("colors") or data.get("palette") or []
        palette = normalize_ai_palette(raw_colors, max_colors=n_colors)
        insight = AiInsightData.model_validate(data)
    except Exception as exc:
        raise AiAnalysisError("火山引擎返回的结构化色卡数据解析失败，请稍后重试。") from exc

    if palette:
        return palette, insight, "volcengine-ark", None

    # Safety fallback if Ark returned valid insight but empty colors
    fallback_palette = await asyncio.to_thread(extract_palette, image_bytes, n_colors)
    return (
        fallback_palette,
        insight,
        "local-kmeans",
        "火山方舟未返回可解析色值列表，已使用本地算法补齐主色卡。",
    )
