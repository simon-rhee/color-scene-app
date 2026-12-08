import { useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Sparkles, Upload } from 'lucide-react';

export default function ImageUploader({
  previewUrl,
  isLoading,
  loadingStage,
  onSelectFile,
  onTrySample,
}) {
  const cameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      onSelectFile(file);
    }
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!isLoading) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (isLoading) return;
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
          className={`relative rounded-2xl border bg-ivory p-5 sm:p-8 transition-all duration-300 ${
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
              使用手机后置镜头即时取景，或从相册上传实景照片。系统将聚类提取主色卡，并跨领域匹配灵感视频。
            </p>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                id="btn-camera-capture"
                type="button"
                disabled={isLoading}
                onClick={() => cameraInputRef.current?.click()}
                className="flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-ink px-5 py-3 text-sm font-medium text-ivory transition hover:bg-ink/90 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <Camera className="h-4 w-4" strokeWidth={1.9} />
                <span>拍照取色</span>
              </button>

              <button
                id="btn-gallery-pick"
                type="button"
                disabled={isLoading}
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
                disabled={isLoading}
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
                  立即提取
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
          className="rounded-2xl border border-stone-line bg-ivory p-3 sm:p-4 shadow-[0_1px_4px_rgba(25,24,22,0.05)]"
        >
          <div className="relative overflow-hidden rounded-xl bg-stone-soft">
            <img
              src={previewUrl}
              alt="当前待解析的场景画面"
              className="w-full max-h-[360px] sm:max-h-[430px] object-cover block"
            />

            {isLoading && (
              <div className="absolute inset-0 bg-ink/35 backdrop-blur-[2px] flex flex-col items-center justify-center p-4 text-center">
                <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-ivory/0 via-ivory/35 to-ivory/0 animate-scan-beam" />
                <div className="relative z-10 rounded-xl border border-ivory/25 bg-ink/80 px-5 py-3.5 text-ivory shadow-lg">
                  <div className="flex items-center justify-center gap-2.5 text-sm font-medium">
                    <RefreshCw className="h-4 w-4 animate-spin text-amber-200" />
                    <span>{loadingStage || '正在提取主色卡与美学特征…'}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-ivory/75">
                    火山方舟多模态提色 · 软件 RGB 渲染成卡 · 跨领域视频检索
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 px-1">
            <p className="text-xs text-muted">
              {isLoading ? '正在深度解析场景色调…' : '已定格取色样张 · 支持随时更换新场景'}
            </p>
            <div className="flex items-center gap-2">
              <button
                id="btn-retake-camera"
                type="button"
                disabled={isLoading}
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/40 disabled:opacity-45 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>重拍</span>
              </button>
              <button
                id="btn-change-gallery"
                type="button"
                disabled={isLoading}
                onClick={() => galleryInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-ink px-3 py-1.5 text-xs font-medium text-ivory transition hover:bg-ink/90 disabled:opacity-45 cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>换图</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
