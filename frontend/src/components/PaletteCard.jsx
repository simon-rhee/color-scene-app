import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Check, Copy, Download, Paintbrush } from 'lucide-react';

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

function toRgbCss(rgb) {
  if (Array.isArray(rgb) && rgb.length === 3) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }
  return 'rgb(184, 93, 59)';
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

async function renderPaletteCardPng({ palette, insight, previewUrl }) {
  const width = 1200;
  const pad = 64;
  const contentW = width - pad * 2;
  let photo = null;

  if (previewUrl) {
    try {
      photo = await loadImage(previewUrl);
    } catch {
      photo = null;
    }
  }

  const photoHeight = photo ? 560 : 0;
  const headerTop = photo ? pad + photoHeight + 48 : pad + 8;
  const spectrumTop = headerTop + 76;
  const swatchesTop = spectrumTop + 68;
  const swatchH = 270;
  const footerTop = swatchesTop + swatchH + 56;
  const height = footerTop + 44;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Museum-paper background
  ctx.fillStyle = '#F6F4EF';
  ctx.fillRect(0, 0, width, height);

  // Subtle card frame
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 28);
  ctx.fillStyle = '#FDFCF9';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#E5E0D5';
  ctx.stroke();

  // Optional framed scene photo (cover fit)
  if (photo) {
    ctx.save();
    drawRoundedRect(ctx, pad, pad, contentW, photoHeight, 20);
    ctx.clip();
    const imgRatio = photo.width / photo.height;
    const boxRatio = contentW / photoHeight;
    let drawW = contentW;
    let drawH = photoHeight;
    let drawX = pad;
    let drawY = pad;
    if (imgRatio > boxRatio) {
      drawH = photoHeight;
      drawW = photoHeight * imgRatio;
      drawX = pad - (drawW - contentW) / 2;
    } else {
      drawW = contentW;
      drawH = contentW / imgRatio;
      drawY = pad - (drawH - photoHeight) / 2;
    }
    ctx.drawImage(photo, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // Title block
  ctx.fillStyle = '#191816';
  ctx.font = '600 36px "Noto Serif SC", Georgia, serif';
  ctx.fillText(insight?.palette_name || 'ColorScene 场景主色卡', pad, headerTop + 14);

  ctx.fillStyle = '#8A847C';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  const subtitle = insight?.palette_name_en || 'RGB Scene Color Palette';
  ctx.fillText(subtitle, pad, headerTop + 46);

  if (insight?.harmony_type) {
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    const tagText = insight.harmony_type;
    const tagW = ctx.measureText(tagText).width + 32;
    drawRoundedRect(ctx, width - pad - tagW, headerTop - 14, tagW, 38, 10);
    ctx.fillStyle = '#F6F4EF';
    ctx.fill();
    ctx.strokeStyle = '#E5E0D5';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#57534E';
    ctx.fillText(tagText, width - pad - tagW + 16, headerTop + 11);
  }

  // Proportional RGB spectrum bar
  const totalPct = palette.reduce((acc, s) => acc + Math.max(s.percentage || 1, 4), 0);
  ctx.save();
  drawRoundedRect(ctx, pad, spectrumTop, contentW, 42, 12);
  ctx.clip();
  let curX = pad;
  palette.forEach((sw, i) => {
    const share = Math.max(sw.percentage || 1, 4) / totalPct;
    const segW = i === palette.length - 1 ? pad + contentW - curX : Math.round(contentW * share);
    ctx.fillStyle = toRgbCss(sw.rgb);
    ctx.fillRect(curX, spectrumTop, segW + 1, 42);
    curX += segW;
  });
  ctx.restore();

  // Individual RGB Pantone-style swatches
  const gap = 18;
  const count = palette.length;
  const tileW = (contentW - gap * (count - 1)) / count;

  palette.forEach((sw, idx) => {
    const x = pad + idx * (tileW + gap);
    const y = swatchesTop;
    const colorBlockH = 166;

    // Tile shell
    ctx.save();
    drawRoundedRect(ctx, x, y, tileW, swatchH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#E5E0D5';
    ctx.stroke();
    ctx.clip();

    // Pure software RGB color block
    ctx.fillStyle = toRgbCss(sw.rgb);
    ctx.fillRect(x, y, tileW, colorBlockH);

    // Percentage pill on swatch
    const pctLabel = `${sw.percentage}%`;
    ctx.font = '500 14px "JetBrains Mono", monospace';
    const pillW = ctx.measureText(pctLabel).width + 18;
    drawRoundedRect(ctx, x + 12, y + colorBlockH - 36, pillW, 24, 6);
    ctx.fillStyle = sw.is_light ? 'rgba(25, 24, 22, 0.12)' : 'rgba(253, 252, 249, 0.2)';
    ctx.fill();
    ctx.fillStyle = sw.is_light ? '#191816' : '#FDFCF9';
    ctx.fillText(pctLabel, x + 21, y + colorBlockH - 19);

    // Metadata footer on swatch
    ctx.fillStyle = '#191816';
    ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sw.name || `色块 ${idx + 1}`, x + 14, y + colorBlockH + 30);

    ctx.fillStyle = '#191816';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText(sw.hex, x + 14, y + colorBlockH + 58);

    ctx.fillStyle = '#8A847C';
    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillText(`RGB(${sw.rgb.join(', ')})`, x + 14, y + colorBlockH + 82);
    ctx.restore();
  });

  // Editorial footer
  ctx.fillStyle = '#8A847C';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('COLORSCENE · VOLCENGINE ARK COLOR EXTRACTION & RGB STUDIO', pad, footerTop + 8);

  return canvas.toDataURL('image/png');
}

export default function PaletteCard({
  palette,
  paletteSource = 'volcengine-ark',
  isRefining = false,
  insight,
  previewUrl,
  activeAccentIndex = 0,
  onSelectThemeColor,
}) {
  const [copiedHex, setCopiedHex] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  if (!palette || palette.length === 0) {
    return null;
  }

  const handleCopySingle = async (hex) => {
    try {
      await copyTextToClipboard(hex);
      setCopiedHex(hex);
      setCopiedAll(false);
      window.setTimeout(() => {
        setCopiedHex((prev) => (prev === hex ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  };

  const handleCopyAll = async () => {
    const allCodes = palette
      .map((item) => `${item.name ? item.name + ' ' : ''}${item.hex} RGB(${item.rgb.join(',')})`)
      .join(' | ');
    try {
      await copyTextToClipboard(allCodes);
      setCopiedAll(true);
      setCopiedHex(null);
      window.setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  };

  const handleExportPng = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await renderPaletteCardPng({ palette, insight, previewUrl });
      const safeName = (insight?.palette_name || 'palette').replace(/[\\/:*?"<>|\s]+/g, '-');
      const fileName = `ColorScene-${safeName}.png`;

      if (Capacitor.isNativePlatform()) {
        const base64Data = dataUrl.split(',')[1];
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });
        await Share.share({
          title: insight?.palette_name || 'ColorScene RGB 色卡',
          text: palette.map((s) => `${s.name || ''} ${s.hex}`).join(' · '),
          url: saved.uri,
          dialogTitle: '保存或分享 RGB 色卡图',
        });
        return;
      }

      const link = document.createElement('a');
      link.download = fileName;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setIsExporting(false);
    }
  };

  const sourceLabel = isRefining
    ? 'INSTANT PREVIEW · 火山方舟精修 RGB 色值中…'
    : paletteSource === 'volcengine-ark'
      ? 'VOLCENGINE ARK · RGB RENDERED'
      : 'LOCAL FALLBACK · RGB RENDERED';

  return (
    <section
      aria-label="提取的主色卡"
      className="animate-fade-up rounded-2xl border border-stone-line glass-card p-4 sm:p-6 shadow-[0_4px_20px_rgba(25,24,22,0.08)] theme-surface-transition"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            {isRefining && (
              <span className="h-1.5 w-1.5 rounded-full bg-terracotta animate-pulse" />
            )}
            <span>{sourceLabel}</span>
          </span>
          <h2 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-ink">
            场景 RGB 制作色卡
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {copiedHex && (
            <span
              id="copy-hex-toast"
              role="status"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] btn-theme-primary"
            >
              <Check className="h-3 w-3" />
              <span>已复制 {copiedHex}</span>
            </span>
          )}

          <button
            id="btn-copy-all-hex"
            type="button"
            onClick={handleCopyAll}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1 text-xs font-medium text-ink transition hover:border-terracotta/50 active:scale-[0.98] cursor-pointer"
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span>已复制全部色值</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-graphite" />
                <span>复制整组色值</span>
              </>
            )}
          </button>

          <button
            id="btn-export-palette-png"
            type="button"
            disabled={isExporting}
            onClick={handleExportPng}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium btn-theme-primary active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isExporting ? '正在生成…' : '下载 RGB 色卡图'}</span>
          </button>
        </div>
      </div>

      {/* Proportional horizontal RGB color spectrum bar */}
      <div
        aria-label="RGB 色彩占比光谱条"
        className="mt-4 flex h-11 w-full overflow-hidden rounded-xl border border-stone-line shadow-inner"
      >
        {palette.map((swatch, idx) => {
          const rgbCss = toRgbCss(swatch.rgb);
          return (
            <button
              key={swatch.hex + idx}
              type="button"
              onClick={() => handleCopySingle(swatch.hex)}
              title={`点击复制 ${swatch.name ? swatch.name + ' ' : ''}${swatch.hex} (${rgbCss})`}
              style={{
                backgroundColor: rgbCss,
                flexGrow: Math.max(swatch.percentage, 8),
                flexBasis: 0,
              }}
              className="relative h-full transition-all duration-300 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ivory cursor-pointer"
            >
              <span className="sr-only">
                复制颜色 {swatch.name} {swatch.hex}，占比 {swatch.percentage}%
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive RGB-rendered Pantone-inspired swatch tiles */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
        {palette.map((swatch, index) => {
          const isCopied = copiedHex === swatch.hex;
          const isThemeBg = activeAccentIndex === index;
          const rgbCss = toRgbCss(swatch.rgb);
          const rgbText = swatch.rgb.join(', ');
          return (
            <div
              key={`${swatch.hex}-${index}`}
              style={{ animationDelay: `${index * 65}ms` }}
              className={`animate-swatch-pop group flex flex-col overflow-hidden rounded-xl border transition-all duration-300 ${
                isThemeBg
                  ? 'border-terracotta ring-2 ring-terracotta/45 shadow-md -translate-y-0.5'
                  : isCopied
                    ? 'border-ink ring-1 ring-ink/30 shadow-sm'
                    : 'border-stone-line bg-paper/60 hover:border-ink/40 hover:-translate-y-1 hover:shadow-sm'
              } ${index === 0 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <button
                id={`swatch-btn-${index}`}
                type="button"
                onClick={() => handleCopySingle(swatch.hex)}
                className="flex flex-col text-left cursor-pointer active:scale-[0.98]"
              >
                <div
                  style={{ backgroundColor: rgbCss }}
                  className="relative flex h-20 sm:h-24 w-full items-end justify-between p-2.5 transition-transform duration-300"
                >
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium backdrop-blur-xs ${
                      swatch.is_light
                        ? 'bg-ink/10 text-ink'
                        : 'bg-ivory/15 text-ivory'
                    }`}
                  >
                    {swatch.percentage}%
                  </span>

                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full transition-transform ${
                      swatch.is_light
                        ? 'bg-ivory/70 text-ink'
                        : 'bg-ink/35 text-ivory'
                    } ${isCopied ? 'scale-105' : 'opacity-85 group-hover:opacity-100'}`}
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </span>
                </div>

                <div className="bg-ivory px-2.5 pt-2.5 pb-1.5">
                  {swatch.name && (
                    <p className="truncate text-xs font-medium text-ink">
                      {swatch.name}
                    </p>
                  )}
                  <div className="mt-0.5 flex items-center justify-between gap-1">
                    <span className="font-mono text-xs sm:text-[13px] font-medium tracking-tight text-ink">
                      {swatch.hex}
                    </span>
                    <span className="text-[10px] text-terracotta font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                      {isCopied ? '已复制' : '复制'}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[10px] text-muted">
                    RGB({rgbText})
                  </p>
                </div>
              </button>

              {onSelectThemeColor && (
                <button
                  id={`swatch-theme-btn-${index}`}
                  type="button"
                  onClick={() => onSelectThemeColor(index)}
                  className={`flex items-center justify-center gap-1 border-t border-stone-line px-2 py-1.5 text-[10px] font-medium transition cursor-pointer ${
                    isThemeBg
                      ? 'btn-theme-primary'
                      : 'bg-paper/75 text-graphite hover:bg-stone-soft hover:text-ink'
                  }`}
                >
                  <Paintbrush className="h-2.5 w-2.5" />
                  <span>{isThemeBg ? '当前背景色' : '设为背景色'}</span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
