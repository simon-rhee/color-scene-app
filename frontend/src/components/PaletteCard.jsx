import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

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

export default function PaletteCard({ palette }) {
  const [copiedHex, setCopiedHex] = useState(null);
  const [copiedAll, setCopiedAll] = useState(false);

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
    const allCodes = palette.map((item) => item.hex).join(', ');
    try {
      await copyTextToClipboard(allCodes);
      setCopiedAll(true);
      setCopiedHex(null);
      window.setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  };

  return (
    <section
      aria-label="提取的主色卡"
      className="animate-fade-up rounded-2xl border border-stone-line bg-ivory p-4 sm:p-6 shadow-[0_1px_3px_rgba(25,24,22,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            EXTRACTED PALETTE · K-MEANS
          </span>
          <h2 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-ink">
            场景主色卡
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {copiedHex && (
            <span
              id="copy-hex-toast"
              role="status"
              className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] text-ivory"
            >
              <Check className="h-3 w-3 text-emerald-300" />
              <span>已复制 {copiedHex}</span>
            </span>
          )}

          <button
            id="btn-copy-all-hex"
            type="button"
            onClick={handleCopyAll}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1 text-xs font-medium text-ink transition hover:border-ink/40 active:scale-[0.98] cursor-pointer"
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                <span>已复制全部色值</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-graphite" />
                <span>复制整组 HEX</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Proportional horizontal color spectrum bar */}
      <div
        aria-label="色彩占比光谱条"
        className="mt-4 flex h-11 w-full overflow-hidden rounded-xl border border-stone-line shadow-inner"
      >
        {palette.map((swatch, idx) => (
          <button
            key={swatch.hex + idx}
            type="button"
            onClick={() => handleCopySingle(swatch.hex)}
            title={`点击复制 ${swatch.hex} (${swatch.percentage}%)`}
            style={{
              backgroundColor: swatch.hex,
              flexGrow: Math.max(swatch.percentage, 8),
              flexBasis: 0,
            }}
            className="relative h-full transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ivory cursor-pointer"
          >
            <span className="sr-only">
              复制颜色 {swatch.hex}，占比 {swatch.percentage}%
            </span>
          </button>
        ))}
      </div>

      {/* Interactive Pantone-inspired swatch tiles */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:gap-3">
        {palette.map((swatch, index) => {
          const isCopied = copiedHex === swatch.hex;
          const rgbText = swatch.rgb.join(', ');
          return (
            <button
              key={swatch.hex + index}
              id={`swatch-btn-${index}`}
              type="button"
              onClick={() => handleCopySingle(swatch.hex)}
              className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-200 active:scale-[0.97] cursor-pointer ${
                isCopied
                  ? 'border-ink ring-1 ring-ink/30 shadow-sm'
                  : 'border-stone-line bg-paper/60 hover:border-ink/40 hover:-translate-y-0.5'
              } ${index === 0 ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <div
                style={{ backgroundColor: swatch.hex }}
                className="relative flex h-20 sm:h-24 w-full items-end justify-between p-2.5"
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

              <div className="bg-ivory px-2.5 py-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs sm:text-[13px] font-medium tracking-tight text-ink">
                    {swatch.hex}
                  </span>
                  <span className="text-[10px] text-terracotta font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                    {isCopied ? '已复制' : '点击复制'}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[10px] text-muted">
                  RGB({rgbText})
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
