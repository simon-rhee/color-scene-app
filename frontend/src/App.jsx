import { useEffect, useState } from 'react';
import { AlertCircle, Palette } from 'lucide-react';
import ImageUploader from './components/ImageUploader.jsx';
import PaletteCard from './components/PaletteCard.jsx';
import AiInsight from './components/AiInsight.jsx';
import VideoFeed from './components/VideoFeed.jsx';

export default function App() {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setHealth(data);
        }
      })
      .catch(() => {
        // Backend health is optional at initial paint
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const runAnalysis = async (file) => {
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });
    setErrorMsg('');
    setIsLoading(true);
    setLoadingStage('正在调用火山方舟多模态识别场景色值…');

    const timer1 = window.setTimeout(() => {
      setLoadingStage('正在解析精确 RGB 色值与美学氛围…');
    }, 3500);
    const timer2 = window.setTimeout(() => {
      setLoadingStage('即将通过 RGB 渲染色卡并匹配灵感视频…');
    }, 12000);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        let detail = '色彩分析失败，请稍后重试。';
        try {
          const errJson = await response.json();
          if (errJson?.detail) detail = errJson.detail;
        } catch {
          // Keep default error message
        }
        throw new Error(detail);
      }

      const data = await response.json();
      setAnalysisResult(data);
    } catch (err) {
      setErrorMsg(err.message || '网络请求异常，请确认后端服务已启动。');
    } finally {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      setIsLoading(false);
      setLoadingStage('');
    }
  };

  const handleTrySample = async () => {
    try {
      setErrorMsg('');
      const resp = await fetch('/sample-scene.jpg');
      if (!resp.ok) {
        throw new Error('示例图片加载失败，请直接拍照或上传本地图片。');
      }
      const blob = await resp.blob();
      const sampleFile = new File([blob], 'sample-scene.jpg', {
        type: blob.type || 'image/jpeg',
      });
      await runAnalysis(sampleFile);
    } catch (err) {
      setErrorMsg(err.message || '示例图片读取失败。');
    }
  };

  const dominantHex = analysisResult?.palette?.[0]?.hex;

  return (
    <div className="relative min-h-dvh flex flex-col">
      <div className="paper-grain-overlay" aria-hidden="true" />

      {/* Subtle ambient color wash tinted by extracted primary color */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 transition-colors duration-700"
        style={{
          background: dominantHex
            ? `radial-gradient(ellipse 80% 70% at 50% -10%, ${dominantHex}22, transparent)`
            : 'radial-gradient(ellipse 80% 70% at 50% -10%, rgba(184,93,59,0.10), transparent)',
        }}
      />

      <header className="relative z-10 border-b border-stone-line bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-line bg-ivory text-terracotta shadow-2xs"
              style={
                dominantHex
                  ? { backgroundColor: dominantHex, color: analysisResult.palette[0].is_light ? '#191816' : '#FDFCF9' }
                  : undefined
              }
            >
              <Palette className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div>
              <h1 className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-ink leading-none">
                ColorScene
              </h1>
              <p className="mt-0.5 text-[11px] text-muted">
                场景色卡提取 · 跨领域视觉灵感
              </p>
            </div>
          </div>

          <span className="hidden sm:inline-flex items-center rounded-md border border-stone-line bg-ivory px-2.5 py-1 font-mono text-[11px] text-graphite">
            MVP · Doubao Seed + Pexels
          </span>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
        <ImageUploader
          previewUrl={previewUrl}
          isLoading={isLoading}
          loadingStage={loadingStage}
          onSelectFile={runAnalysis}
          onTrySample={handleTrySample}
        />

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50/80 px-4 py-3 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{errorMsg}</span>
          </div>
        )}

        {analysisResult?.warnings?.length > 0 && (
          <div
            role="status"
            className="space-y-1 rounded-xl border border-stone-line bg-ivory px-4 py-3 text-xs leading-relaxed text-graphite"
          >
            {analysisResult.warnings.map((warn, idx) => (
              <p key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
                <span>{warn}</span>
              </p>
            ))}
          </div>
        )}

        {analysisResult && (
          <>
            <PaletteCard
              palette={analysisResult.palette}
              paletteSource={analysisResult.palette_source}
              insight={analysisResult.insight}
              previewUrl={previewUrl}
            />
            <AiInsight insight={analysisResult.insight} />
            <VideoFeed
              videos={analysisResult.videos}
              searchQueries={analysisResult.insight?.search_queries}
              pexelsConfigured={health?.pexels_configured ?? false}
            />
          </>
        )}
      </main>

      <footer className="relative z-10 border-t border-stone-line bg-ivory/60 py-4 text-center text-[11px] text-muted">
        <div className="mx-auto flex max-w-4xl flex-col sm:flex-row items-center justify-between gap-1.5 px-4 sm:px-6">
          <span>ColorScene 阶段一 MVP · Mobile-First Color & Video Inspiration</span>
          {health && (
            <span className="font-mono">
              API: {health.status} · AI:{' '}
              {health.ai_configured ? 'Ready' : 'Local Fallback'} · Pexels:{' '}
              {health.pexels_configured ? 'Ready' : 'Key Required'}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
