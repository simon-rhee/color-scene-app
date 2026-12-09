import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Palette, Settings } from 'lucide-react';
import ImageUploader from './components/ImageUploader.jsx';
import PaletteCard from './components/PaletteCard.jsx';
import AiInsight from './components/AiInsight.jsx';
import VideoFeed from './components/VideoFeed.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import {
  fetchDouyinRecommendations,
  fetchPreviewPalette,
  fetchSceneInsight,
  getServiceHealth,
  loadSettings,
  saveSettings,
} from './services/colorSceneApi.js';

export default function App() {
  const [settings, setSettings] = useState(() => loadSettings());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [palette, setPalette] = useState(null);
  const [paletteSource, setPaletteSource] = useState('local-kmeans');
  const [insight, setInsight] = useState(null);
  const [videos, setVideos] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [health, setHealth] = useState(null);

  const [isPaletteLoading, setIsPaletteLoading] = useState(false);
  const [isInsightLoading, setIsInsightLoading] = useState(false);
  const [isVideosLoading, setIsVideosLoading] = useState(false);

  const abortControllerRef = useRef(null);
  const runIdRef = useRef(0);

  useEffect(() => {
    let active = true;
    getServiceHealth(settings)
      .then((data) => {
        if (active && data) {
          setHealth(data);
        }
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    return () => {
      active = false;
    };
  }, [settings]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleSaveSettings = (nextSettings) => {
    const saved = saveSettings(nextSettings);
    setSettings(saved);
  };

  const runAnalysis = async (file) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const currentRunId = ++runIdRef.current;

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });

    setErrorMsg('');
    setWarnings([]);
    setPalette(null);
    setPaletteSource('local-kmeans');
    setInsight(null);
    setVideos(null);
    setIsPaletteLoading(true);
    setIsInsightLoading(true);
    setIsVideosLoading(false);

    const isStale = () => runIdRef.current !== currentRunId || controller.signal.aborted;

    // Stage 1 (Fast preview): immediate RGB preview swatches
    const previewPromise = fetchPreviewPalette(file, settings, controller.signal)
      .then((data) => {
        if (!isStale() && data?.palette?.length) {
          setPalette((prev) => prev || data.palette);
        }
      })
      .catch(() => {
        // Non-blocking preview
      })
      .finally(() => {
        if (!isStale()) {
          setIsPaletteLoading(false);
        }
      });

    // Stage 2 (Async): Volcengine Ark multimodal RGB color extraction + aesthetic critique
    let insightData = null;
    try {
      insightData = await fetchSceneInsight(file, settings, controller.signal);
      if (isStale()) return;

      setPalette(insightData.palette);
      setPaletteSource(insightData.palette_source || 'volcengine-ark');
      setInsight(insightData.insight);
      setWarnings(insightData.warnings || []);
    } catch (err) {
      if (err.name === 'AbortError' || isStale()) return;
      setErrorMsg(err.message || '网络请求异常，请检查网络或在右上角「设置」中确认接口配置。');
      return;
    } finally {
      if (!isStale()) {
        setIsInsightLoading(false);
      }
    }

    await previewPromise;
    if (isStale() || !insightData?.insight?.search_queries) return;

    // Stage 3 (Async): Volcengine Ark 3-domain Douyin content recommendations
    setIsVideosLoading(true);
    try {
      const videoData = await fetchDouyinRecommendations(
        {
          search_queries: insightData.insight.search_queries,
          palette: insightData.palette || [],
          palette_name: insightData.insight.palette_name || '',
          harmony_type: insightData.insight.harmony_type || '',
          mood_tags: insightData.insight.mood_tags || [],
        },
        settings,
        controller.signal
      );
      if (isStale()) return;

      setVideos(videoData.videos);
      if (videoData.warnings?.length) {
        setWarnings((prev) => [...prev, ...videoData.warnings]);
      }
    } catch (err) {
      if (err.name === 'AbortError' || isStale()) return;
      setWarnings((prev) => [...prev, '抖音内容推荐请求超时，稍后可重新尝试。']);
      setVideos({ fashion: [], nature: [], design: [] });
    } finally {
      if (!isStale()) {
        setIsVideosLoading(false);
      }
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

  const dominantSwatch = palette?.[0];
  const dominantRgbCss = dominantSwatch
    ? `rgb(${dominantSwatch.rgb.join(', ')})`
    : null;
  const isImageScanning = isPaletteLoading && !palette;

  return (
    <div className="relative min-h-dvh flex flex-col">
      <div className="paper-grain-overlay" aria-hidden="true" />

      {/* Subtle ambient color wash tinted by extracted primary RGB color */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-72 transition-colors duration-700"
        style={{
          background: dominantSwatch
            ? `radial-gradient(ellipse 80% 70% at 50% -10%, rgba(${dominantSwatch.rgb.join(', ')}, 0.14), transparent)`
            : 'radial-gradient(ellipse 80% 70% at 50% -10%, rgba(184,93,59,0.10), transparent)',
        }}
      />

      <header className="relative z-10 border-b border-stone-line bg-paper/85 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-line bg-ivory text-terracotta shadow-2xs transition-colors duration-500"
              style={
                dominantRgbCss
                  ? {
                      backgroundColor: dominantRgbCss,
                      color: dominantSwatch.is_light ? '#191816' : '#FDFCF9',
                    }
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
                火山方舟提色 · RGB 色卡制作 · 抖音灵感推荐
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center rounded-md border border-stone-line bg-ivory px-2.5 py-1 font-mono text-[11px] text-graphite">
              MVP · {health?.model || settings.arkModel || 'doubao-seed-evolving'} · Douyin
            </span>
            <button
              id="btn-open-settings"
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="打开接口与密钥设置"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-line bg-ivory px-2.5 text-xs font-medium text-ink transition hover:border-ink/40 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-graphite" />
              <span>设置</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-5 sm:space-y-6 sm:px-6 sm:py-8">
        <ImageUploader
          previewUrl={previewUrl}
          isLoading={isImageScanning}
          loadingStage="正在读取场景并启动异步色彩分析…"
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

        {warnings.length > 0 && (
          <div
            role="status"
            className="space-y-1.5 rounded-xl border border-stone-line bg-ivory px-4 py-3 text-xs leading-relaxed text-graphite"
          >
            {warnings.map((warn, idx) => (
              <p key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
                <span>{warn}</span>
              </p>
            ))}
            {settings.mode === 'direct' && !settings.arkApiKey && (
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="mt-1 inline-flex items-center rounded-lg bg-ink px-3 py-1 text-[11px] font-medium text-ivory hover:bg-ink/90 cursor-pointer"
              >
                去填写火山方舟 ARK_API_KEY
              </button>
            )}
          </div>
        )}

        {palette && (
          <PaletteCard
            palette={palette}
            paletteSource={paletteSource}
            isRefining={isInsightLoading}
            insight={insight}
            previewUrl={previewUrl}
          />
        )}

        {(isInsightLoading || insight) && (
          <AiInsight
            insight={insight}
            isLoading={isInsightLoading}
            modelName={health?.model || settings.arkModel}
          />
        )}

        {(isInsightLoading || isVideosLoading || videos) && (
          <VideoFeed
            videos={videos}
            searchQueries={insight?.search_queries}
            isLoading={isVideosLoading}
            waitingForInsight={isInsightLoading && !insight}
          />
        )}
      </main>

      <footer className="relative z-10 border-t border-stone-line bg-ivory/60 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-[11px] text-muted">
        <div className="mx-auto flex max-w-4xl flex-col sm:flex-row items-center justify-between gap-1.5 px-4 sm:px-6">
          <span>ColorScene 阶段一 MVP · Volcengine Ark Color & Douyin Inspiration</span>
          {health && (
            <span className="font-mono">
              API: {health.status} · 火山方舟:{' '}
              {health.ai_configured ? 'Ready' : 'Local Fallback'} · 抖音推荐:{' '}
              {health.douyin_provider === 'volcengine-ark' ? 'Ark Ready' : 'Fallback'}
            </span>
          )}
        </div>
      </footer>

      <SettingsModal
        key={isSettingsOpen ? 'open' : 'closed'}
        isOpen={isSettingsOpen}
        settings={settings}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
