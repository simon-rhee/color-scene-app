"""火山方舟 (Volcengine Ark) 抖音跨领域内容推荐模块（支持可选联网搜索插件与快速精选推荐）。"""

from __future__ import annotations

import os
from urllib.parse import quote

import httpx

try:
    from .ai_analyzer import (
        extract_output_text,
        get_ai_model_name,
        get_ark_responses_url,
        is_ai_configured,
        parse_json_object,
    )
    from .schemas import ColorSwatch, VideoFeedData, VideoItem, VideoSearchQueries
except ImportError:  # pragma: no cover
    from ai_analyzer import (
        extract_output_text,
        get_ai_model_name,
        get_ark_responses_url,
        is_ai_configured,
        parse_json_object,
    )
    from schemas import ColorSwatch, VideoFeedData, VideoItem, VideoSearchQueries


def is_web_search_enabled() -> bool:
    return os.getenv("ARK_ENABLE_WEB_SEARCH", "false").strip().lower() in ("1", "true", "yes", "on")


def _build_douyin_search_url(keyword: str) -> str:
    clean = " ".join((keyword or "").split()) or "色彩搭配灵感"
    return f"https://www.douyin.com/search/{quote(clean)}"


def _normalize_hashtags(raw_tags: object) -> list[str]:
    if not isinstance(raw_tags, list):
        return []
    result: list[str] = []
    for tag in raw_tags:
        s = str(tag or "").strip().lstrip("#").strip()
        if s and s not in result:
            result.append(f"#{s}")
        if len(result) >= 4:
            break
    return result


def _extract_verified_douyin_urls(payload: dict) -> list[dict]:
    """Extract verified Douyin citation links from Ark web_search annotations if present."""
    urls: list[dict] = []
    seen: set[str] = set()
    for item in payload.get("output") or []:
        if not isinstance(item, dict) or item.get("type") != "message":
            continue
        for part in item.get("content") or []:
            if not isinstance(part, dict):
                continue
            for ann in part.get("annotations") or []:
                if not isinstance(ann, dict):
                    continue
                url = str(ann.get("url") or "").strip()
                if url and "douyin.com" in url and url not in seen:
                    seen.add(url)
                    urls.append({"url": url, "title": str(ann.get("title") or "").strip()})
    return urls


def _pick_accent_rgb(palette: list[ColorSwatch], idx: int) -> list[int]:
    if palette:
        return list(palette[idx % len(palette)].rgb)
    defaults = [
        [184, 93, 59],
        [118, 138, 112],
        [21, 89, 143],
    ]
    return defaults[idx % len(defaults)]


def _parse_domain_items(
    raw_list: object,
    domain: str,
    fallback_query: str,
    palette: list[ColorSwatch],
    verified_urls: list[dict],
    source_tag: str,
    limit: int = 3,
) -> list[VideoItem]:
    if not isinstance(raw_list, list):
        return []

    verified_set = {u["url"] for u in verified_urls}
    items: list[VideoItem] = []

    for idx, raw in enumerate(raw_list[:limit]):
        if not isinstance(raw, dict):
            continue
        title = str(raw.get("title") or "").strip()
        summary = str(raw.get("summary") or "").strip()
        keyword = str(raw.get("search_keyword") or fallback_query).strip() or fallback_query
        if not title:
            continue

        raw_url = str(raw.get("douyin_url") or "").strip()
        is_live = bool(raw_url and raw_url in verified_set)
        final_url = raw_url if is_live else _build_douyin_search_url(keyword)

        raw_rgb = raw.get("accent_rgb")
        if isinstance(raw_rgb, list) and len(raw_rgb) == 3:
            try:
                accent_rgb = [max(0, min(255, int(round(float(c))))) for c in raw_rgb]
            except (TypeError, ValueError):
                accent_rgb = _pick_accent_rgb(palette, idx)
        else:
            accent_rgb = _pick_accent_rgb(palette, idx)

        items.append(
            VideoItem(
                id=f"{domain}-{idx + 1}",
                title=title,
                summary=summary or f"围绕「{keyword}」的同色系抖音视觉灵感内容。",
                hashtags=_normalize_hashtags(raw.get("hashtags")) or [f"#{keyword.split()[0]}", "#色彩美学"],
                search_keyword=keyword,
                douyin_url=final_url,
                style_tip=str(raw.get("style_tip") or "").strip(),
                accent_rgb=accent_rgb,
                source=source_tag,
                is_live_link=is_live,
            )
        )
    return items


def _build_local_douyin_recommendations(
    queries: VideoSearchQueries,
    palette: list[ColorSwatch],
    palette_name: str = "",
) -> VideoFeedData:
    """Offline fallback Douyin recommendation cards when ARK_API_KEY is not configured."""
    title_prefix = palette_name or "场景同色系"
    primary_hex = palette[0].hex if palette else "#B85D3B"
    accent_hex = palette[-1].hex if palette else "#15598F"

    def _make_cards(domain: str, query: str, templates: list[tuple[str, str, list[str], str]]) -> list[VideoItem]:
        cards: list[VideoItem] = []
        for idx, (t, s, tags, tip) in enumerate(templates):
            kw = f"{query} {tags[0].lstrip('#')}".strip()
            cards.append(
                VideoItem(
                    id=f"{domain}-local-{idx + 1}",
                    title=t,
                    summary=s,
                    hashtags=tags,
                    search_keyword=kw,
                    douyin_url=_build_douyin_search_url(kw),
                    style_tip=tip,
                    accent_rgb=_pick_accent_rgb(palette, idx),
                    source="local-fallback",
                    is_live_link=False,
                )
            )
        return cards

    return VideoFeedData(
        fashion=_make_cards(
            "fashion",
            queries.fashion,
            [
                (
                    f"{title_prefix}氛围感 OOTD｜{primary_hex} 高级配色穿搭",
                    f"以主色 {primary_hex} 打造松弛感外搭层次，搭配小面积 {accent_hex} 配饰形成视觉焦点。",
                    ["#色彩穿搭", "#松弛感穿搭", "#高级感配色"],
                    "重点参考自然日光下的棉麻、针织面料质感与 7:2:1 配色比例。",
                ),
                (
                    f"显白不出错的「{queries.fashion}」一周穿搭模板",
                    "拆解低饱和色系在通勤与周末出游中的叠穿技巧，轻松复刻照片里的色彩情绪。",
                    ["#每日穿搭", "#色调灵感", "#质感穿搭"],
                    "留意视频中的鞋包与丝巾点缀色，呼应场景主色卡的冷暖平衡。",
                ),
            ],
        ),
        nature=_make_cards(
            "nature",
            queries.nature,
            [
                (
                    f"把「{title_prefix}」装进镜头｜同色系自然光影 vlog",
                    f"呈现与 {primary_hex} 高度契合的黄金时刻光线与自然地貌层次，自带电影调色质感。",
                    ["#风景大片", "#电影感调色", "#治愈系风景"],
                    "适合参考逆光剪影、树影斑驳与慢镜头推拉的氛围营造方式。",
                ),
                (
                    f"小众旅行取景地｜{queries.nature} 沉浸式实拍",
                    "同色系自然肌理与建筑微风交织，非常适合作为摄影调色与旅拍构图参考。",
                    ["#旅拍灵感", "#自然色卡", "#氛围感视频"],
                    "观察天空、植被与地面的明度落差，复刻自然通透感。",
                ),
            ],
        ),
        design=_make_cards(
            "design",
            queries.design,
            [
                (
                    f"{title_prefix}家居软装配色｜如何把照片搬进家里",
                    f"将主色 {primary_hex} 落地到墙面与微水泥肌理，用 {accent_hex} 摆件点亮空间层次。",
                    ["#室内设计", "#软装配色", "#空间美学"],
                    "关注哑光石材、原木与织物的材质过渡，避免高饱和色过载。",
                ),
                (
                    f"平面与海报调色拆解｜{queries.design} 视觉灵感",
                    "将场景色卡直接应用于字体排版、包装与品牌视觉，快速拿捏情绪高级感。",
                    ["#平面设计", "#配色方案", "#设计灵感"],
                    "可直接使用本页提取的 RGB/HEX 数值作为主底色与强调色。",
                ),
            ],
        ),
    )


def _build_douyin_prompt(
    queries: VideoSearchQueries,
    palette: list[ColorSwatch],
    palette_name: str,
    harmony_type: str,
    mood_tags: list[str],
    per_domain: int,
    use_web_search: bool,
) -> str:
    palette_lines = (
        "\n".join(
            f"- {sw.name or '色块'} {sw.hex} RGB({', '.join(map(str, sw.rgb))}) 占比 {sw.percentage}%"
            for sw in palette
        )
        if palette
        else "- 未提供具体色卡，请结合检索词推荐"
    )
    mood_text = "、".join(mood_tags) if mood_tags else "自然高级"
    web_hint = (
        "请优先使用联网搜索工具检索抖音上真实存在的同色系热门视频，如果获取到真实 douyin.com 链接请填入 douyin_url，否则留空字符串。"
        if use_web_search
        else "请基于抖音热门内容生态与审美趋势，为每个领域策划真实可检索的抖音视频灵感推荐卡片（douyin_url 留空字符串，前端将自动跳转到对应的抖音搜索结果页，切勿编造虚假的抖音视频链接）。"
    )

    return (
        "你是抖音内容生态与色彩视觉策划专家。请根据下方场景色卡和美学特征，为用户推荐值得在抖音刷看和参考的跨领域灵感内容。\n\n"
        f"色卡名称：{palette_name or '场景主色卡'}\n"
        f"色彩和谐：{harmony_type or '自然平衡'}\n"
        f"情绪标签：{mood_text}\n"
        f"提取色卡：\n{palette_lines}\n"
        f"初始方向词：时尚穿搭「{queries.fashion}」｜自然风光「{queries.nature}」｜空间/平面设计「{queries.design}」\n\n"
        f"{web_hint}\n\n"
        "请只输出一个标准 JSON 对象（不要 Markdown 代码块，不要任何多余说明），格式如下：\n"
        "{\n"
        '  "fashion": [\n'
        "    {\n"
        '      "title": "12-24 字抖音爆款风格标题（具体生动）",\n'
        '      "summary": "35-65 字推荐理由，结合具体颜色说明画面或穿搭亮点",\n'
        '      "hashtags": ["#话题1", "#话题2", "#话题3"],\n'
        '      "search_keyword": "精准简洁的抖音中文搜索词（2-4 个词，空格分隔，不含 #）",\n'
        '      "style_tip": "18-35 字拍摄、配色比例或看点提示",\n'
        '      "accent_rgb": [196, 134, 102],\n'
        '      "douyin_url": ""\n'
        "    }\n"
        "  ],\n"
        '  "nature": [ ... ],\n'
        '  "design": [ ... ]\n'
        "}\n"
        f"要求：fashion、nature、design 三个数组各返回 {per_domain} 条互不重复的高质量抖音推荐内容；accent_rgb 请从上方提取色卡的 RGB 中挑选最贴合该条内容的颜色。"
    )


async def recommend_douyin_content(
    queries: VideoSearchQueries,
    palette: list[ColorSwatch] | None = None,
    palette_name: str = "",
    harmony_type: str = "",
    mood_tags: list[str] | None = None,
    per_domain: int = 3,
) -> tuple[VideoFeedData, str | None]:
    """Use Volcengine Ark to generate or web-search 3-domain Douyin inspiration recommendations."""
    palette_list = palette or []
    mood_list = mood_tags or []

    if not is_ai_configured():
        return (
            _build_local_douyin_recommendations(queries, palette_list, palette_name),
            "当前未配置 ARK_API_KEY，抖音灵感推荐已切换为本地示例模板。",
        )

    api_key = os.getenv("ARK_API_KEY", "").strip()
    url = get_ark_responses_url()
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    want_web_search = is_web_search_enabled()
    warning: str | None = None
    payload: dict | None = None
    used_web_search = False

    async with httpx.AsyncClient(timeout=90.0) as client:
        if want_web_search:
            ws_body = {
                "model": get_ai_model_name(),
                "reasoning": {"effort": "minimal"},
                "tools": [{"type": "web_search", "max_keyword": 3, "limit": 9}],
                "input": [
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "input_text",
                                "text": _build_douyin_prompt(
                                    queries,
                                    palette_list,
                                    palette_name,
                                    harmony_type,
                                    mood_list,
                                    per_domain,
                                    use_web_search=True,
                                ),
                            }
                        ],
                    }
                ],
            }
            try:
                ws_resp = await client.post(url, headers=headers, json=ws_body)
                if ws_resp.status_code == 200:
                    payload = ws_resp.json()
                    used_web_search = True
                elif ws_resp.status_code == 404 and "ToolNotOpen" in ws_resp.text:
                    warning = "当前火山方舟账号尚未开通联网搜索插件，已自动使用火山方舟原生抖音灵感推荐模式。"
            except Exception:
                warning = "火山方舟联网插件暂不可用，已自动切换为原生抖音灵感推荐模式。"

        if payload is None:
            body = {
                "model": get_ai_model_name(),
                "reasoning": {"effort": "minimal"},
                "input": [
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "input_text",
                                "text": _build_douyin_prompt(
                                    queries,
                                    palette_list,
                                    palette_name,
                                    harmony_type,
                                    mood_list,
                                    per_domain,
                                    use_web_search=False,
                                ),
                            }
                        ],
                    }
                ],
            }
            try:
                resp = await client.post(url, headers=headers, json=body)
                resp.raise_for_status()
                payload = resp.json()
            except Exception:
                return (
                    _build_local_douyin_recommendations(queries, palette_list, palette_name),
                    "火山方舟抖音推荐请求暂时超时，已展示本地灵感模板，可稍后重试。",
                )

    raw_text = extract_output_text(payload)
    if not raw_text:
        return (
            _build_local_douyin_recommendations(queries, palette_list, palette_name),
            "火山方舟未返回有效推荐文本，已展示本地灵感模板。",
        )

    try:
        parsed = parse_json_object(raw_text)
    except Exception:
        return (
            _build_local_douyin_recommendations(queries, palette_list, palette_name),
            "火山方舟推荐内容格式解析异常，已展示本地灵感模板。",
        )

    verified_urls = _extract_verified_douyin_urls(payload) if used_web_search else []
    source_tag = "ark-web-search" if used_web_search else "ark-douyin"

    feed = VideoFeedData(
        fashion=_parse_domain_items(
            parsed.get("fashion"), "fashion", queries.fashion, palette_list, verified_urls, source_tag, per_domain
        ),
        nature=_parse_domain_items(
            parsed.get("nature"), "nature", queries.nature, palette_list, verified_urls, source_tag, per_domain
        ),
        design=_parse_domain_items(
            parsed.get("design"), "design", queries.design, palette_list, verified_urls, source_tag, per_domain
        ),
    )

    if not (feed.fashion or feed.nature or feed.design):
        return (
            _build_local_douyin_recommendations(queries, palette_list, palette_name),
            "火山方舟返回的抖音推荐列表为空，已使用本地灵感模板补齐。",
        )

    return feed, warning
