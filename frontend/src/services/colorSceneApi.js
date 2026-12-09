import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';

const DouyinLauncher = registerPlugin('DouyinLauncher');

const SETTINGS_STORAGE_KEY = 'colorscene_settings_v2';
const DEFAULT_ARK_BASE_URL =
  (import.meta.env.VITE_DEFAULT_ARK_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3')
    .trim()
    .replace(/\/+$/, '');
const DEFAULT_ARK_MODEL =
  (import.meta.env.VITE_DEFAULT_ARK_MODEL || 'doubao-seed-evolving').trim();
const BUILTIN_DEFAULT_ARK_KEY = (import.meta.env.VITE_DEFAULT_ARK_API_KEY || '').trim();

export function isNativeApp() {
  return Capacitor.isNativePlatform();
}

export function createDefaultArkProfile() {
  return {
    id: 'default-volcengine-ark',
    name: '默认火山方舟 API',
    apiKey: BUILTIN_DEFAULT_ARK_KEY,
    model: DEFAULT_ARK_MODEL,
    baseUrl: DEFAULT_ARK_BASE_URL,
    isBuiltIn: true,
  };
}

export function loadSettings() {
  const defaultMode = isNativeApp() ? 'direct' : 'backend';
  const builtIn = createDefaultArkProfile();
  const defaults = {
    mode: defaultMode,
    activeProfileId: builtIn.id,
    profiles: [builtIn],
    backendUrl: '',
  };

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);

    let profiles = Array.isArray(parsed.profiles) && parsed.profiles.length > 0
      ? parsed.profiles.map((p) => ({
          id: String(p.id || `custom-${Date.now()}`),
          name: String(p.name || '自定义火山方舟 API').trim(),
          apiKey: String(p.apiKey || '').trim(),
          model: String(p.model || DEFAULT_ARK_MODEL).trim() || DEFAULT_ARK_MODEL,
          baseUrl: String(p.baseUrl || DEFAULT_ARK_BASE_URL).trim().replace(/\/+$/, ''),
          isBuiltIn: Boolean(p.isBuiltIn),
        }))
      : [builtIn];

    // Ensure built-in default profile exists and inherits build-time default key if empty
    const hasBuiltIn = profiles.some((p) => p.id === builtIn.id);
    if (!hasBuiltIn) {
      profiles = [builtIn, ...profiles];
    } else if (BUILTIN_DEFAULT_ARK_KEY) {
      profiles = profiles.map((p) =>
        p.id === builtIn.id && !p.apiKey ? { ...p, apiKey: BUILTIN_DEFAULT_ARK_KEY } : p
      );
    }

    const activeProfileId = profiles.some((p) => p.id === parsed.activeProfileId)
      ? parsed.activeProfileId
      : profiles[0].id;

    return {
      mode: parsed.mode === 'direct' || parsed.mode === 'backend' ? parsed.mode : defaultMode,
      activeProfileId,
      profiles,
      backendUrl: String(parsed.backendUrl || '').trim().replace(/\/+$/, ''),
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(next) {
  const builtIn = createDefaultArkProfile();
  const profiles =
    Array.isArray(next.profiles) && next.profiles.length > 0
      ? next.profiles.map((p) => ({
          id: String(p.id || `custom-${Date.now()}`),
          name: String(p.name || '自定义 API').trim(),
          apiKey: String(p.apiKey || '').trim(),
          model: String(p.model || DEFAULT_ARK_MODEL).trim() || DEFAULT_ARK_MODEL,
          baseUrl: String(p.baseUrl || DEFAULT_ARK_BASE_URL).trim().replace(/\/+$/, ''),
          isBuiltIn: Boolean(p.isBuiltIn),
        }))
      : [builtIn];

  const activeProfileId = profiles.some((p) => p.id === next.activeProfileId)
    ? next.activeProfileId
    : profiles[0].id;

  const cleaned = {
    mode: next.mode === 'direct' ? 'direct' : 'backend',
    activeProfileId,
    profiles,
    backendUrl: String(next.backendUrl || '').trim().replace(/\/+$/, ''),
  };

  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota errors
  }
  return cleaned;
}

export function getActiveProfile(settings) {
  const list = settings?.profiles || [];
  return (
    list.find((p) => p.id === settings?.activeProfileId) ||
    list[0] ||
    createDefaultArkProfile()
  );
}

/**
 * Open Douyin search directly in the installed Douyin Android App (snssdk1128://),
 * automatically falling back to the Douyin web search URL if Douyin App isn't installed.
 */
export async function openInDouyinApp(keyword, webUrl) {
  const cleanKeyword = (keyword || '色彩搭配灵感').trim();
  const safeWebUrl =
    webUrl || `https://www.douyin.com/search/${encodeURIComponent(cleanKeyword)}`;
  const schemeUrl = `snssdk1128://search?keyword=${encodeURIComponent(cleanKeyword)}`;

  if (isNativeApp()) {
    try {
      const result = await DouyinLauncher.openDouyinApp({
        keyword: cleanKeyword,
        webUrl: safeWebUrl,
      });
      return result || { openedApp: true, fallbackWeb: false };
    } catch {
      window.open(safeWebUrl, '_blank', 'noopener,noreferrer');
      return { openedApp: false, fallbackWeb: true };
    }
  }

  // Mobile web fallback: attempt app scheme, or open web version cleanly
  const isMobileUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  if (isMobileUa) {
    window.location.href = schemeUrl;
    window.setTimeout(() => {
      window.open(safeWebUrl, '_blank', 'noopener,noreferrer');
    }, 1100);
    return { openedApp: true, fallbackWeb: false };
  }

  window.open(safeWebUrl, '_blank', 'noopener,noreferrer');
  return { openedApp: false, fallbackWeb: true };
}

/**
 * Open Douyin search page in external system browser (Android) or new tab (Web).
 */
export async function openInDouyinWeb(webUrl) {
  if (!webUrl) return;
  if (isNativeApp()) {
    try {
      await DouyinLauncher.openWebUrl({ url: webUrl });
      return;
    } catch {
      // Fallback below
    }
  }
  window.open(webUrl, '_blank', 'noopener,noreferrer');
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0').toUpperCase())
      .join('')
  );
}

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function describeHueZh(rgb) {
  const [deg, s, v] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
  if (s < 0.14) {
    if (v > 0.82) return { zh: '暖白米调', warm: true };
    if (v < 0.25) return { zh: '深邃炭黑', warm: false };
    return { zh: '静谧中性灰', warm: v > 0.55 };
  }
  if (deg < 18 || deg >= 342) return { zh: '陶土暖红', warm: true };
  if (deg < 42) return { zh: '琥珀橘棕', warm: true };
  if (deg < 68) return { zh: '暖阳金黄', warm: true };
  if (deg < 155) return { zh: '鼠尾草绿', warm: false };
  if (deg < 195) return { zh: '青碧海蓝', warm: false };
  if (deg < 252) return { zh: '地中海蓝', warm: false };
  if (deg < 300) return { zh: '暮色靛紫', warm: false };
  return { zh: '干燥玫瑰', warm: true };
}

function loadBitmapFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function extractLocalPaletteFromFile(file, nColors = 5) {
  const img = await loadBitmapFromFile(file);
  const maxDim = 120;
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const pixels = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 32) {
      pixels.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  if (pixels.length === 0) {
    return [
      {
        name: '暖白米调',
        hex: '#F6F4EF',
        rgb: [246, 244, 239],
        ratio: 1,
        percentage: 100,
        is_light: true,
      },
    ];
  }

  const k = Math.min(nColors, pixels.length);
  const centroids = [pixels[Math.floor(pixels.length / 2)].slice()];
  while (centroids.length < k) {
    let bestIdx = 0;
    let bestDist = -1;
    const step = Math.max(1, Math.floor(pixels.length / 500));
    for (let i = 0; i < pixels.length; i += step) {
      const p = pixels[i];
      let minDist = Infinity;
      for (const c of centroids) {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < minDist) minDist = d;
      }
      if (minDist > bestDist) {
        bestDist = minDist;
        bestIdx = i;
      }
    }
    centroids.push(pixels[bestIdx].slice());
  }

  const counts = new Array(k).fill(0);
  for (let iter = 0; iter < 10; iter++) {
    const sums = Array.from({ length: k }, () => [0, 0, 0]);
    counts.fill(0);
    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      let best = 0;
      let minDist = Infinity;
      for (let j = 0; j < k; j++) {
        const c = centroids[j];
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < minDist) {
          minDist = d;
          best = j;
        }
      }
      counts[best]++;
      sums[best][0] += p[0];
      sums[best][1] += p[1];
      sums[best][2] += p[2];
    }
    for (let j = 0; j < k; j++) {
      if (counts[j] > 0) {
        centroids[j] = [
          sums[j][0] / counts[j],
          sums[j][1] / counts[j],
          sums[j][2] / counts[j],
        ];
      }
    }
  }

  const total = counts.reduce((a, b) => a + b, 0) || 1;
  const clusters = centroids
    .map((c, idx) => ({
      rgb: [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])],
      count: counts[idx],
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);

  const rawRatios = clusters.map((c) => c.count / total);
  const percentages = rawRatios.map((r) => Math.round(r * 1000) / 10);
  const pctDrift = Math.round((100 - percentages.reduce((a, b) => a + b, 0)) * 10) / 10;
  if (percentages.length > 0) percentages[0] = Math.round((percentages[0] + pctDrift) * 10) / 10;

  return clusters.map((c, idx) => {
    const [r, g, b] = c.rgb;
    const isLight = 0.299 * r + 0.587 * g + 0.114 * b > 165;
    return {
      name: describeHueZh(c.rgb).zh,
      hex: rgbToHex(r, g, b),
      rgb: c.rgb,
      ratio: Math.round(rawRatios[idx] * 10000) / 10000,
      percentage: percentages[idx],
      is_light: isLight,
    };
  });
}

async function imageFileToJpegDataUrl(file, maxEdge = 1280) {
  const img = await loadBitmapFromFile(file);
  const scale = Math.min(1, maxEdge / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#F6F4EF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.86);
}

function extractArkOutputText(payload) {
  if (typeof payload?.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }
  const chunks = [];
  for (const item of payload?.output || []) {
    if (item?.type !== 'message') continue;
    for (const part of item.content || []) {
      if ((part?.type === 'output_text' || part?.type === 'text') && typeof part.text === 'string') {
        chunks.push(part.text);
      }
    }
  }
  return chunks.join('');
}

function parseJsonObject(rawText) {
  let text = (rawText || '').trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) text = fenced[1].trim();
  if (!text.startsWith('{')) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end > start) text = text.slice(start, end + 1);
  }
  return JSON.parse(text);
}

function normalizeAiPalette(rawColors, maxColors = 5) {
  const parsed = [];
  const seen = new Set();
  for (const item of rawColors || []) {
    if (!item || typeof item !== 'object') continue;
    let rgb = null;
    if (Array.isArray(item.rgb) && item.rgb.length === 3) {
      rgb = item.rgb.map((v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0))));
    } else if (typeof item.hex === 'string') {
      const m = item.hex.trim().match(/^#?([0-9a-fA-F]{6})$/);
      if (m) {
        const h = m[1];
        rgb = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      }
    }
    if (!rgb) continue;
    const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
    if (seen.has(hex)) continue;
    seen.add(hex);
    const weight = Number(item.percentage) > 0 ? Number(item.percentage) : 1;
    parsed.push({ rgb, hex, weight, name: String(item.name || '').trim() });
    if (parsed.length >= maxColors) break;
  }
  if (!parsed.length) return [];
  parsed.sort((a, b) => b.weight - a.weight);
  const total = parsed.reduce((acc, x) => acc + x.weight, 0);
  const percentages = parsed.map((x) => Math.round((x.weight / total) * 1000) / 10);
  const drift = Math.round((100 - percentages.reduce((a, b) => a + b, 0)) * 10) / 10;
  percentages[0] = Math.round((percentages[0] + drift) * 10) / 10;

  return parsed.map((item, idx) => ({
    name: item.name,
    hex: item.hex,
    rgb: item.rgb,
    ratio: Math.round((item.weight / total) * 10000) / 10000,
    percentage: percentages[idx],
    is_light: 0.299 * item.rgb[0] + 0.587 * item.rgb[1] + 0.114 * item.rgb[2] > 165,
  }));
}

function buildLocalInsight(palette) {
  const primary = palette[0];
  const secondary = palette[1] || primary;
  const accent = palette[palette.length - 1];
  const pInfo = describeHueZh(primary.rgb);
  const sInfo = describeHueZh(secondary.rgb);
  const warmCount = palette.filter((sw) => describeHueZh(sw.rgb).warm).length;

  const paletteName =
    warmCount >= 3
      ? `暖意${pInfo.zh.slice(0, 2)}交响`
      : warmCount === 0
        ? `静谧${pInfo.zh.slice(0, 2)}诗篇`
        : `${pInfo.zh.slice(0, 2)}与${sInfo.zh.slice(0, 2)}`;

  return {
    palette_name: paletteName,
    palette_name_en: 'On-Device RGB Scene Study',
    mood_tags: warmCount >= 3 ? ['日光温润', '松弛高级', '质感叙事', '自然肌理'] : ['清透克制', '层次分明', '静谧秩序', '极简留白'],
    harmony_type: warmCount >= 3 ? '低饱和暖调大地色' : '冷暖平衡复色调',
    aesthetic_summary: `画面以 ${primary.hex}（占比 ${primary.percentage}%）作为视觉基调，辅以 ${secondary.hex}（${secondary.percentage}%）构建色阶层次，并以 ${accent.hex} 点亮局部焦点。整体质感自然舒缓，层次分明。`,
    application_tips: `穿搭建议以 ${primary.hex} 与 ${secondary.hex} 作为大面积服装基底，用少量 ${accent.hex} 配饰提亮重心；空间或平面设计中可保留 60% 浅中性留白以放大色彩呼吸感。`,
    search_queries: {
      fashion: `${pInfo.zh} 穿搭 氛围感`,
      nature: `${pInfo.zh} 风景 光影 治愈`,
      design: `${pInfo.zh} 空间设计 配色灵感`,
    },
  };
}

function buildLocalDouyinFeed(queries, palette, paletteName) {
  const prefix = paletteName || '场景同色系';
  const primaryHex = palette[0]?.hex || '#B85D3B';
  const accentHex = palette[palette.length - 1]?.hex || '#15598F';
  const pickRgb = (idx) => palette[idx % palette.length]?.rgb || [184, 93, 59];
  const dyUrl = (kw) => `https://www.douyin.com/search/${encodeURIComponent(kw)}`;

  const make = (domain, q, list) =>
    list.map((row, idx) => ({
      id: `${domain}-local-${idx + 1}`,
      title: row.title,
      summary: row.summary,
      hashtags: row.tags,
      search_keyword: `${q} ${row.tags[0].replace('#', '')}`.trim(),
      douyin_url: dyUrl(`${q} ${row.tags[0].replace('#', '')}`.trim()),
      style_tip: row.tip,
      accent_rgb: pickRgb(idx),
      source: 'local-fallback',
      is_live_link: false,
    }));

  return {
    fashion: make('fashion', queries.fashion, [
      {
        title: `${prefix}氛围感 OOTD｜${primaryHex} 高级配色穿搭`,
        summary: `以主色 ${primaryHex} 打造松弛外搭层次，搭配小面积 ${accentHex} 配饰形成视觉焦点。`,
        tags: ['#色彩穿搭', '#松弛感穿搭', '#高级感配色'],
        tip: '重点参考自然光下的亚麻、针织面料质感与 7:2:1 配色比例。',
      },
      {
        title: `不挑肤色的「${queries.fashion}」一周穿搭模板`,
        summary: '拆解低饱和色系在通勤与周末出游中的叠穿技巧，轻松复刻照片里的色彩情绪。',
        tags: ['#每日穿搭', '#色调灵感', '#质感穿搭'],
        tip: '留意鞋包与丝巾点缀色，呼应场景主色卡的冷暖平衡。',
      },
      {
        title: `普通人也能穿出电影感｜${primaryHex} 同色系叠穿`,
        summary: '通过明暗深浅过渡拉长身形比例，打造不费力的日常氛围感造型。',
        tags: ['#同色系穿搭', '#氛围感OOTD', '#秋冬配色'],
        tip: '上下装选择相近明度，配饰用对比色点睛。',
      },
    ]),
    nature: make('nature', queries.nature, [
      {
        title: `把「${prefix}」装进镜头｜同色系自然光影 vlog`,
        summary: `呈现与 ${primaryHex} 高度契合的黄金时刻光线与自然地貌层次，自带电影调色质感。`,
        tags: ['#风景大片', '#电影感调色', '#治愈系风景'],
        tip: '适合参考逆光剪影、树影斑驳与慢镜头推拉的氛围营造方式。',
      },
      {
        title: `小众旅行取景地｜${queries.nature} 沉浸式实拍`,
        summary: '同色系自然肌理与建筑微风交织，非常适合作为摄影调色与旅拍构图参考。',
        tags: ['#旅拍灵感', '#自然色卡', '#氛围感视频'],
        tip: '观察天空、植被与地面的明度落差，复刻自然通透感。',
      },
      {
        title: `自然配色美学｜日落与微风里的 ${primaryHex}`,
        summary: '感受自然界自带的和谐色阶变化，为手机摄影与后期调色提供直接灵感。',
        tags: ['#手机摄影', '#后期调色', '#自然美学'],
        tip: '适当降低高光并保留暗部暖调，还原胶片质感。',
      },
    ]),
    design: make('design', queries.design, [
      {
        title: `${prefix}家居软装配色｜如何把照片搬进家里`,
        summary: `将主色 ${primaryHex} 落地到墙面与微水泥肌理，用 ${accentHex} 摆件点亮空间层次。`,
        tags: ['#室内设计', '#软装配色', '#空间美学'],
        tip: '关注哑光石材、原木与织物的材质过渡，避免高饱和色过载。',
      },
      {
        title: `平面与海报调色拆解｜${queries.design} 视觉灵感`,
        summary: '将场景色卡直接应用于字体排版、包装与品牌视觉，快速拿捏情绪高级感。',
        tags: ['#平面设计', '#配色方案', '#设计灵感'],
        tip: '可直接使用本页提取的 RGB/HEX 数值作为主底色与强调色。',
      },
      {
        title: `把生活色卡做成高定家居｜6:3:1 空间黄金比例`,
        summary: '主墙面占 60%、大型家具占 30%、陶瓷绿植占 10%，还原画廊级居住氛围。',
        tags: ['#家居灵感', '#侘寂风装修', '#色彩搭配'],
        tip: '留白面积充足才能凸显主色卡的温和高级感。',
      },
    ]),
  };
}

async function postArkResponses(profile, body) {
  const url = `${profile.baseUrl || DEFAULT_ARK_BASE_URL}/responses`;
  const headers = {
    Authorization: `Bearer ${profile.apiKey}`,
    'Content-Type': 'application/json',
  };

  if (isNativeApp()) {
    const resp = await CapacitorHttp.post({
      url,
      headers,
      data: body,
      connectTimeout: 20000,
      readTimeout: 120000,
    });
    if (resp.status < 200 || resp.status >= 300) {
      throw new Error(`火山方舟请求失败（HTTP ${resp.status}），请检查当前 API 密钥与模型名称。`);
    }
    return typeof resp.data === 'string' ? JSON.parse(resp.data) : resp.data;
  }

  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    throw new Error(`火山方舟请求失败（HTTP ${resp.status}），请检查当前 API 密钥与模型名称。`);
  }
  return resp.json();
}

async function readErrorDetail(response, fallback) {
  try {
    const errJson = await response.json();
    if (errJson?.detail) return errJson.detail;
  } catch {
    // Ignore parse errors
  }
  return fallback;
}

export async function getServiceHealth(settings) {
  const profile = getActiveProfile(settings);
  if (settings.mode === 'direct') {
    const configured = Boolean(profile.apiKey && profile.apiKey !== 'your_ark_api_key_here');
    return {
      status: 'ok',
      ai_configured: configured,
      douyin_provider: configured ? 'volcengine-ark' : 'local-fallback',
      web_search_enabled: false,
      model: profile.model || DEFAULT_ARK_MODEL,
      profile_name: profile.name,
      run_mode: 'direct',
    };
  }

  const base = settings.backendUrl || '';
  const resp = await fetch(`${base}/api/health`);
  if (!resp.ok) return null;
  const data = await resp.json();
  return { ...data, profile_name: 'FastAPI 后端', run_mode: 'backend' };
}

export async function fetchPreviewPalette(file, settings, signal) {
  if (settings.mode === 'direct') {
    const palette = await extractLocalPaletteFromFile(file, 5);
    return { palette };
  }

  const base = settings.backendUrl || '';
  const form = new FormData();
  form.append('file', file);
  const resp = await fetch(`${base}/api/palette`, {
    method: 'POST',
    body: form,
    signal,
  });
  if (!resp.ok) return null;
  return resp.json();
}

export async function fetchSceneInsight(file, settings, signal) {
  const profile = getActiveProfile(settings);
  if (settings.mode === 'direct') {
    const localPalette = await extractLocalPaletteFromFile(file, 5);
    if (!profile.apiKey || profile.apiKey === 'your_ark_api_key_here') {
      return {
        palette: localPalette,
        palette_source: 'local-kmeans',
        insight: buildLocalInsight(localPalette),
        warnings: [
          '当前所选 API 配置未填写密钥，已使用本地离线 RGB 引擎；可在底部「设置」页编辑或新增自己的火山方舟 API。',
        ],
      };
    }

    const dataUrl = await imageFileToJpegDataUrl(file, 1280);
    const prompt =
      '你是一位兼具色彩心理学、专业平面调色、时尚造型与空间设计背景的视觉艺术总监。\n' +
      '请直接观察这张场景图片，从审美与视觉层次角度精准提取 5 个最具代表性的核心色值（包含大面积基底主色与关键视觉焦点色），并完成色彩美学解析。\n\n' +
      '请只输出一个标准 JSON 对象（不要 Markdown 代码块、不要任何额外说明）：\n' +
      '{\n' +
      '  "colors": [{"name": "2-5字中文色名", "rgb": [196, 134, 102], "hex": "#C48666", "percentage": 36.0}],\n' +
      '  "palette_name": "4-10字中文诗意色卡名",\n' +
      '  "palette_name_en": "2-5词英文副标题",\n' +
      '  "mood_tags": ["3-5个中文情绪标签"],\n' +
      '  "harmony_type": "色彩和谐类型",\n' +
      '  "aesthetic_summary": "80-150字中文美学解读",\n' +
      '  "application_tips": "60-110字中文跨界搭配建议",\n' +
      '  "search_queries": {"fashion": "抖音时尚穿搭中文词", "nature": "抖音自然风光中文词", "design": "抖音空间设计中文词"}\n' +
      '}\n' +
      '要求：colors 必须包含 5 个元素按占比降序，rgb 为 0-255 整数数组且与 hex 一致，percentage 总和为 100。';

    const payload = await postArkResponses(profile, {
      model: profile.model || DEFAULT_ARK_MODEL,
      reasoning: { effort: 'low' },
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_image', image_url: dataUrl },
            { type: 'input_text', text: prompt },
          ],
        },
      ],
    });

    const parsed = parseJsonObject(extractArkOutputText(payload));
    const palette = normalizeAiPalette(parsed.colors || parsed.palette || [], 5);
    return {
      palette: palette.length ? palette : localPalette,
      palette_source: palette.length ? 'volcengine-ark' : 'local-kmeans',
      insight: {
        palette_name: parsed.palette_name || '场景主色卡',
        palette_name_en: parsed.palette_name_en || 'Scene Color Study',
        mood_tags: Array.isArray(parsed.mood_tags) ? parsed.mood_tags : ['自然和谐'],
        harmony_type: parsed.harmony_type || '自然平衡调',
        aesthetic_summary: parsed.aesthetic_summary || '',
        application_tips: parsed.application_tips || '',
        search_queries: {
          fashion: parsed.search_queries?.fashion || '同色系穿搭 氛围感',
          nature: parsed.search_queries?.nature || '自然风光 治愈光影',
          design: parsed.search_queries?.design || '室内设计 配色灵感',
        },
      },
      warnings: [],
    };
  }

  const base = settings.backendUrl || '';
  const form = new FormData();
  form.append('file', file);
  const resp = await fetch(`${base}/api/insight`, {
    method: 'POST',
    body: form,
    signal,
  });
  if (!resp.ok) {
    throw new Error(await readErrorDetail(resp, '色彩美学解析失败，请稍后重试。'));
  }
  return resp.json();
}

export async function fetchDouyinRecommendations(reqPayload, settings, signal) {
  const profile = getActiveProfile(settings);
  if (settings.mode === 'direct') {
    const {
      search_queries: queries,
      palette = [],
      palette_name: paletteName = '',
      harmony_type: harmonyType = '',
      mood_tags: moodTags = [],
    } = reqPayload;

    if (!profile.apiKey || profile.apiKey === 'your_ark_api_key_here') {
      return {
        videos: buildLocalDouyinFeed(queries, palette, paletteName),
        warnings: [],
      };
    }

    const paletteLines = palette
      .map((sw) => `- ${sw.name || '色块'} ${sw.hex} RGB(${sw.rgb.join(', ')}) 占比 ${sw.percentage}%`)
      .join('\n');

    const prompt =
      '你是抖音内容生态与色彩视觉策划专家。请根据下方场景色卡和美学特征，为用户推荐值得在抖音刷看和参考的跨领域灵感内容。\n\n' +
      `色卡名称：${paletteName}\n色彩和谐：${harmonyType}\n情绪标签：${moodTags.join('、')}\n` +
      `提取色卡：\n${paletteLines}\n` +
      `初始方向词：时尚穿搭「${queries.fashion}」｜自然风光「${queries.nature}」｜空间/平面设计「${queries.design}」\n\n` +
      '请只输出一个标准 JSON 对象（不要 Markdown 代码块）：\n' +
      '{"fashion": [{"title":"12-24字抖音标题","summary":"35-65字推荐理由","hashtags":["#话题1","#话题2","#话题3"],"search_keyword":"2-4个抖音中文词","style_tip":"18-35字视觉看点","accent_rgb":[196,134,102]}], "nature": [...], "design": [...]}\n' +
      '要求：fashion、nature、design 各返回 3 条，accent_rgb 从上方提取色卡的 RGB 中选择。';

    try {
      const payload = await postArkResponses(profile, {
        model: profile.model || DEFAULT_ARK_MODEL,
        reasoning: { effort: 'minimal' },
        input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }] }],
      });
      const parsed = parseJsonObject(extractArkOutputText(payload));
      const normalize = (arr, domain, fallbackQ) =>
        (Array.isArray(arr) ? arr.slice(0, 3) : []).map((raw, idx) => {
          const kw = String(raw.search_keyword || fallbackQ).trim() || fallbackQ;
          const rgb =
            Array.isArray(raw.accent_rgb) && raw.accent_rgb.length === 3
              ? raw.accent_rgb.map((v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0))))
              : palette[idx % Math.max(1, palette.length)]?.rgb || [184, 93, 59];
          return {
            id: `${domain}-${idx + 1}`,
            title: String(raw.title || '').trim() || `${paletteName}灵感推荐`,
            summary: String(raw.summary || '').trim(),
            hashtags: Array.isArray(raw.hashtags)
              ? raw.hashtags.slice(0, 4).map((t) => `#${String(t).replace(/^#+/, '').trim()}`)
              : [`#${kw.split(/\s+/)[0]}`],
            search_keyword: kw,
            douyin_url: `https://www.douyin.com/search/${encodeURIComponent(kw)}`,
            style_tip: String(raw.style_tip || '').trim(),
            accent_rgb: rgb,
            source: 'ark-douyin',
            is_live_link: false,
          };
        });

      return {
        videos: {
          fashion: normalize(parsed.fashion, 'fashion', queries.fashion),
          nature: normalize(parsed.nature, 'nature', queries.nature),
          design: normalize(parsed.design, 'design', queries.design),
        },
        warnings: [],
      };
    } catch {
      return {
        videos: buildLocalDouyinFeed(queries, palette, paletteName),
        warnings: ['火山方舟抖音推荐请求超时，已展示离线灵感模板。'],
      };
    }
  }

  const base = settings.backendUrl || '';
  const resp = await fetch(`${base}/api/videos/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reqPayload),
    signal,
  });
  if (!resp.ok) {
    throw new Error(await readErrorDetail(resp, '抖音内容推荐获取失败，请稍后重试。'));
  }
  return resp.json();
}
