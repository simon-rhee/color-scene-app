/**
 * Dynamic Background Theme Engine for ColorScene.
 * - Before any palette is extracted: stays cleanly on DEFAULT_THEME.
 * - After palette extraction (or when user clicks any swatch's "设为背景色"):
 *   applies the selected RGB color directly as the live App background with
 *   animated companion-color aura orbs and auto-calculated contrast ink.
 */

const DEFAULT_THEME = {
  isDynamic: false,
  canvas: '#F6F4EF',
  canvasGradientEnd: '#EFECE4',
  bgInk: '#191816',
  bgMuted: '#6B655D',
  headerBg: 'rgba(246, 244, 239, 0.88)',
  headerBorder: '#E5E0D5',
  surface: 'rgba(253, 252, 249, 0.96)',
  surfaceSoft: '#EDE9E0',
  border: '#E5E0D5',
  accent: '#B85D3B',
  accentInk: '#FDFCF9',
  accentSoft: 'rgba(184, 93, 59, 0.14)',
  secondary: '#768A70',
  orb1: 'rgba(184, 93, 59, 0.10)',
  orb2: 'rgba(118, 138, 112, 0.08)',
  orb3: 'rgba(212, 180, 151, 0.12)',
  metaColor: '#F6F4EF',
  accentHex: '#F6F4EF',
  accentName: '默认纸感主题',
  accentIndex: -1,
};

function clamp(v, min = 0, max = 255) {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function mixRgb(baseRgb, tintRgb, tintWeight) {
  const w = Math.max(0, Math.min(1, tintWeight));
  return [
    clamp(baseRgb[0] * (1 - w) + tintRgb[0] * w),
    clamp(baseRgb[1] * (1 - w) + tintRgb[1] * w),
    clamp(baseRgb[2] * (1 - w) + tintRgb[2] * w),
  ];
}

function rgbToHex(rgb) {
  return (
    '#' +
    rgb
      .map((c) => clamp(c).toString(16).padStart(2, '0').toUpperCase())
      .join('')
  );
}

function rgbToCss(rgb) {
  return `rgb(${clamp(rgb[0])}, ${clamp(rgb[1])}, ${clamp(rgb[2])})`;
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const s = clamp(v) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbSaturation(rgb) {
  const rn = rgb[0] / 255;
  const gn = rgb[1] / 255;
  const bn = rgb[2] / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  return max === 0 ? 0 : (max - min) / max;
}

/**
 * Pick the most expressive primary scene color as the initial background color.
 */
export function pickBackgroundSwatchIndex(palette) {
  if (!Array.isArray(palette) || palette.length === 0) return 0;
  let bestIdx = 0;
  let bestScore = -1;
  palette.forEach((sw, idx) => {
    const sat = rgbSaturation(sw.rgb);
    const lum = relativeLuminance(sw.rgb);
    const extremePenalty = lum > 0.88 || lum < 0.03 ? 0.45 : 1.0;
    const areaBoost = 0.7 + (sw.ratio || 0.2) * 0.8;
    const score = (sat + 0.22) * extremePenalty * areaBoost;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

export function computeThemeFromPalette(palette, preferredIndex = null) {
  if (!Array.isArray(palette) || palette.length === 0) {
    return DEFAULT_THEME;
  }

  const bgIdx =
    preferredIndex !== null && preferredIndex >= 0 && preferredIndex < palette.length
      ? preferredIndex
      : pickBackgroundSwatchIndex(palette);

  const bgSwatch = palette[bgIdx] || palette[0];
  const companions = palette.filter((_, idx) => idx !== bgIdx);
  const comp1 = companions[0] || bgSwatch;
  const comp2 = companions[1] || comp1;

  const bgRgb = bgSwatch.rgb;
  const bgLum = relativeLuminance(bgRgb);
  const bgIsDark = bgLum < 0.42;

  // Slightly deeper/richer gradient tail for depth on the full-screen background
  const bgTailRgb = bgIsDark
    ? mixRgb(bgRgb, [14, 14, 18], 0.22)
    : mixRgb(bgRgb, comp1.rgb, 0.16);

  // Header & text placed directly on the colored background
  const bgInk = bgIsDark ? '#FDFCF9' : '#191816';
  const bgMuted = bgIsDark ? 'rgba(253, 252, 249, 0.76)' : 'rgba(25, 24, 22, 0.68)';
  const headerBg = `rgba(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]}, 0.78)`;
  const headerBorder = bgIsDark
    ? 'rgba(253, 252, 249, 0.18)'
    : 'rgba(25, 24, 22, 0.12)';

  // Elevated frosted cards stay super legible over ANY background color
  const surface = bgIsDark
    ? 'rgba(253, 252, 249, 0.93)'
    : 'rgba(253, 252, 249, 0.90)';
  const surfaceSoftRgb = mixRgb([244, 242, 236], bgRgb, 0.12);
  const borderColor = bgIsDark
    ? 'rgba(253, 252, 249, 0.24)'
    : `rgba(${clamp(bgRgb[0] * 0.65)}, ${clamp(bgRgb[1] * 0.65)}, ${clamp(bgRgb[2] * 0.65)}, 0.22)`;

  // Button / interactive accent derived from the selected background swatch
  let accentRgb = bgRgb;
  if (bgLum > 0.76) {
    accentRgb = mixRgb(bgRgb, [28, 26, 24], 0.34);
  }
  const accentLum = relativeLuminance(accentRgb);
  const accentInk = accentLum > 0.5 ? '#191816' : '#FDFCF9';

  return {
    isDynamic: true,
    canvas: rgbToCss(bgRgb),
    canvasGradientEnd: rgbToCss(bgTailRgb),
    bgInk,
    bgMuted,
    headerBg,
    headerBorder,
    surface,
    surfaceSoft: rgbToCss(surfaceSoftRgb),
    border: borderColor,
    accent: rgbToCss(accentRgb),
    accentInk,
    accentSoft: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.16)`,
    secondary: rgbToCss(comp1.rgb),
    orb1: `rgba(${comp1.rgb[0]}, ${comp1.rgb[1]}, ${comp1.rgb[2]}, ${bgIsDark ? 0.38 : 0.32})`,
    orb2: `rgba(${comp2.rgb[0]}, ${comp2.rgb[1]}, ${comp2.rgb[2]}, ${bgIsDark ? 0.34 : 0.28})`,
    orb3: bgIsDark
      ? 'rgba(255, 255, 255, 0.14)'
      : `rgba(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]}, 0.26)`,
    metaColor: rgbToHex(bgRgb),
    accentHex: bgSwatch.hex,
    accentName: bgSwatch.name || bgSwatch.hex,
    accentIndex: bgIdx,
  };
}

export function applyThemeToDocument(theme) {
  const t = theme || DEFAULT_THEME;
  const root = document.documentElement;
  root.style.setProperty('--theme-canvas', t.canvas);
  root.style.setProperty('--theme-canvas-end', t.canvasGradientEnd);
  root.style.setProperty('--theme-bg-ink', t.bgInk);
  root.style.setProperty('--theme-bg-muted', t.bgMuted);
  root.style.setProperty('--theme-header-bg', t.headerBg);
  root.style.setProperty('--theme-header-border', t.headerBorder);
  root.style.setProperty('--theme-surface', t.surface);
  root.style.setProperty('--theme-surface-soft', t.surfaceSoft);
  root.style.setProperty('--theme-border', t.border);
  root.style.setProperty('--theme-accent', t.accent);
  root.style.setProperty('--theme-accent-ink', t.accentInk);
  root.style.setProperty('--theme-accent-soft', t.accentSoft);
  root.style.setProperty('--theme-secondary', t.secondary);
  root.style.setProperty('--theme-orb-1', t.orb1);
  root.style.setProperty('--theme-orb-2', t.orb2);
  root.style.setProperty('--theme-orb-3', t.orb3);

  let metaTheme = document.querySelector('meta[name="theme-color"]');
  if (!metaTheme) {
    metaTheme = document.createElement('meta');
    metaTheme.setAttribute('name', 'theme-color');
    document.head.appendChild(metaTheme);
  }
  metaTheme.setAttribute('content', t.metaColor || '#F6F4EF');
}

export function resetDefaultTheme() {
  applyThemeToDocument(DEFAULT_THEME);
  return DEFAULT_THEME;
}

export { DEFAULT_THEME };
