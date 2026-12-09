import { useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Sparkles, Upload } from 'lucide-react';

export default function ImageUploader({
  previewUrl,
  fileName,
  isLoading,
  isAnalyzing,
  hasAnalyzed,
  loadingStage,
  onSelectFile,
  onStartAnalysis,
  onTrySample,
}) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const busy = isLoading || isAnalyzing;

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      onSelectFile(file);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!busy) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (busy) return;
    const file = event.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onSelectFile(file);
    }
  };

  return (
    <section aria-label="场景图片采集" className="w-full">
      <input
        id="camera-upload-input"
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        id="gallery-upload-input"
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {!previewUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative rounded-2xl border bg-ivory p-5 sm:p-8 transition-all duration-300 theme-surface-transition ${
            isDragging
              ? 'border-terracotta shadow-md scale-[1.005]'
              : 'border-stone-line shadow-[0_1px_3px_rgba(25,24,22,0.04)]'
          }`}
        >
          <div className="mx-auto max-w-xl text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-stone-line bg-paper text-ink">
              <Camera className="h-5 w-5" strokeWidth={1.7} />
            </div>

            <h2 className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-ink">
              捕捉此刻的色彩切片
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-graphite">
              拍照或从相册上传实景照片，确认画面后点击「开始分析」，由火山方舟提取精确 RGB 色卡并应用为 App 主题色。
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                id="btn-camera-capture"
                type="button"
                disabled={busy}
                onClick={() => cameraInputRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-medium btn-theme-primary active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-4 w-4" strokeWidth={1.9} />
                <span>拍照取色</span>
              </button>

              <button
                id="btn-gallery-pick"
                type="button"
                disabled={busy}
                onClick={() => galleryInputRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl border border-stone-line bg-paper px-5 py-3 text-sm font-medium text-ink transition hover:border-ink/40 hover:bg-stone-soft/50 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <ImagePlus className="h-4 w-4" strokeWidth={1.9} />
                <span>相册选图</span>
              </button>
            </div>

            <div className="mt-4 hidden sm:flex items-center justify-center gap-2 text-xs text-muted">
              <Upload className="h-3.5 w-3.5" />
              <span>支持拖拽 JPG / PNG / WebP 图片至此处（最大 15MB）</span>
            </div>

            <div className="mt-6 border-t border-stone-line pt-5">
              <button
                id="btn-try-sample"
                type="button"
                disabled={busy}
                onClick={onTrySample}
                className="group inline-flex w-full sm:w-auto items-center justify-between sm:justify-center gap-3.5 rounded-xl border border-stone-line bg-paper/75 px-3.5 py-2.5 text-left transition hover:border-terracotta/50 hover:bg-paper active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <img
                    src="/sample-scene.jpg"
                    alt="地中海陶土庭院实景示例"
                    className="h-11 w-14 rounded-lg object-cover border border-stone-line"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                      <Sparkles className="h-3.5 w-3.5 text-terracotta" />
                      <span>用示例实景图体验</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      地中海午后陶土墙、橄榄枝与钴蓝陶瓶
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-ivory px-2.5 py-1 text-[11px] font-medium text-terracotta border border-stone-line group-hover:border-terracotta/40">
                  载入样图
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="rounded-2xl border border-stone-line bg-ivory p-3.5 sm:p-4 shadow-[0_1px_4px_rgba(25,24,22,0.05)] theme-surface-transition"
        >
          <div className="relative overflow-hidden rounded-xl bg-stone-soft">
            <img
              src={previewUrl}
              alt="当前待解析的场景画面"
              className="w-full max-h-[360px] sm:max-h-[430px] object-cover block"
            />

            {busy && (
              <div className="absolute inset-0 bg-ink/35 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-ivory/0 via-ivory/35 to-ivory/0 animate-scan-beam" />
                <div className="relative z-10 rounded-xl border border-ivory/25 bg-ink/80 px-5 py-3.5 text-ivory shadow-lg">
                  <div className="flex items-center justify-center gap-2.5 text-sm font-medium">
                    <RefreshCw className="h-4 w-4 animate-spin text-amber-200" />
                    <span>{loadingStage || '正在上传并分析主色卡…'}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-ivory/75">
                    火山方舟多模态提色 · 软件 RGB 渲染成卡 · 抖音跨领域推荐
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-3.5 space-y-3 px-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-ink">
                  {busy
                    ? '正在上传照片并提取色卡…'
                    : hasAnalyzed
                      ? '已完成本张照片的色彩分析'
                      : '照片已就绪 · 确认画面后点击下方开始分析'}
                </p>
                {fileName && (
                  <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                    {fileName}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  id="btn-retake-camera"
                  type="button"
                  disabled={busy}
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40 disabled:opacity-45 cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>重拍</span>
                </button>
                <button
                  id="btn-change-gallery"
                  type="button"
                  disabled={busy}
                  onClick={() => galleryInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40 disabled:opacity-45 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>换图</span>
                </button>
              </div>
            </div>

            <button
              id="btn-start-analysis"
              type="button"
              disabled={busy}
              onClick={onStartAnalysis}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold btn-theme-primary shadow-xs active:scale-[0.99] disabled:opacity-55 cursor-pointer"
            >
              {busy ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>正在上传并分析色卡…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>{hasAnalyzed ? '重新分析色卡' : '开始分析色卡'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
