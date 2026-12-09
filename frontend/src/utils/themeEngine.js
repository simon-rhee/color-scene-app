/**
 * Dynamic UI Theme Engine for ColorScene.
 * Converts an extracted RGB palette into accessible, harmonious CSS custom properties
 * that tint the canvas, surfaces, borders, buttons, header, and bottom navigation bar.
 */

const DEFAULT_THEME = {
  canvas: '#F6F4EF',
  surface: '#FDFCF9',
  surfaceSoft: '#EDE9E0',
  border: '#E5E0D5',
  accent: '#B85D3B',
  accentInk: '#FDFCF9',
  accentSoft: 'rgba(184, 93, 59, 0.13)',
  secondary: '#768A70',
  wash1: 'rgba(184, 93, 59, 0.12)',
  wash2: 'rgba(118, 138, 112, 0.08)',
  metaColor: '#F6F4EF',
  accentHex: '#B85D3B',
  accentName: '默认赤陶主题',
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
 * Pick the most expressive accent color from the palette (unless user selected an index).
 */
export function pickAccentSwatchIndex(palette) {
  if (!Array.isArray(palette) || palette.length === 0) return 0;
  let bestIdx = 0;
  let bestScore = -1;
  palette.forEach((sw, idx) => {
    const sat = rgbSaturation(sw.rgb);
    const lum = relativeLuminance(sw.rgb);
    // Prefer colors with nice visual presence (not pure white/black)
    const lumPenalty = lum > 0.82 || lum < 0.04 ? 0.35 : 1.0;
    const weightBoost = 0.65 + (sw.ratio || 0.2) * 0.6;
    const score = (sat + 0.18) * lumPenalty * weightBoost;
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

  const primary = palette[0];
  const accentIdx =
    preferredIndex !== null && preferredIndex >= 0 && preferredIndex < palette.length
      ? preferredIndex
      : pickAccentSwatchIndex(palette);
  const accentSwatch = palette[accentIdx] || primary;
  const secondarySwatch =
    palette.find((_, idx) => idx !== accentIdx) || primary;

  const basePaper = [246, 244, 239];
  const baseIvory = [253, 252, 249];
  const baseSoft = [237, 233, 224];
  const baseBorder = [229, 224, 213];

  const canvasRgb = mixRgb(basePaper, primary.rgb, 0.14);
  const surfaceRgb = mixRgb(baseIvory, primary.rgb, 0.05);
  const surfaceSoftRgb = mixRgb(baseSoft, primary.rgb, 0.18);
  const borderRgb = mixRgb(baseBorder, accentSwatch.rgb, 0.24);

  // Ensure button/accent ink has crisp contrast
  const accentLum = relativeLuminance(accentSwatch.rgb);
  let accentRgb = accentSwatch.rgb;
  let accentInk = '#FDFCF9';
  if (accentLum > 0.52) {
    accentInk = '#191816';
  }
  // If an accent is almost pure white, slightly deepen it for visible UI controls
  if (accentLum > 0.86) {
    accentRgb = mixRgb(accentSwatch.rgb, [25, 24, 22], 0.22);
    accentInk = '#191816';
  }

  return {
    canvas: rgbToCss(canvasRgb),
    surface: rgbToCss(surfaceRgb),
    surfaceSoft: rgbToCss(surfaceSoftRgb),
    border: rgbToCss(borderRgb),
    accent: rgbToCss(accentRgb),
    accentInk,
    accentSoft: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.15)`,
    secondary: rgbToCss(secondarySwatch.rgb),
    wash1: `rgba(${accentSwatch.rgb[0]}, ${accentSwatch.rgb[1]}, ${accentSwatch.rgb[2]}, 0.22)`,
    wash2: `rgba(${secondarySwatch.rgb[0]}, ${secondarySwatch.rgb[1]}, ${secondarySwatch.rgb[2]}, 0.14)`,
    metaColor: rgbToHex(canvasRgb),
    accentHex: accentSwatch.hex,
    accentName: accentSwatch.name || accentSwatch.hex,
    accentIndex: accentIdx,
  };
}

export function applyThemeToDocument(theme) {
  const t = theme || DEFAULT_THEME;
  const root = document.documentElement;
  root.style.setProperty('--theme-canvas', t.canvas);
  root.style.setProperty('--theme-surface', t.surface);
  root.style.setProperty('--theme-surface-soft', t.surfaceSoft);
  root.style.setProperty('--theme-border', t.border);
  root.style.setProperty('--theme-accent', t.accent);
  root.style.setProperty('--theme-accent-ink', t.accentInk);
  root.style.setProperty('--theme-accent-soft', t.accentSoft);
  root.style.setProperty('--theme-secondary', t.secondary);
  root.style.setProperty('--theme-wash-1', t.wash1);
  root.style.setProperty('--theme-wash-2', t.wash2);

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
