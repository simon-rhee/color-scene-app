import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Clapperboard,
  Paintbrush,
  Palette,
} from 'lucide-react';
import ImageUploader from './components/ImageUploader.jsx';
import PaletteCard from './components/PaletteCard.jsx';
import AiInsight from './components/AiInsight.jsx';
import VideoFeed from './components/VideoFeed.jsx';
import BottomNav from './components/BottomNav.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';
import {
  fetchDouyinRecommendations,
  fetchPreviewPalette,
  fetchSceneInsight,
  getActiveProfile,
  getServiceHealth,
  loadSettings,
  saveSettings,
} from './services/colorSceneApi.js';
import {
  applyThemeToDocument,
  computeThemeFromPalette,
  DEFAULT_THEME,
  resetDefaultTheme,
} from './utils/themeEngine.js';

export default function App() {
  const [settings, setSettings] = useState(() => loadSettings());
  const [activeView, setActiveView] = useState('capture'); // 'capture' | 'palette' | 'douyin' | 'settings'

  const [selectedFile, setSelectedFile] = useState(null);
  const [hasAnalyzedCurrent, setHasAnalyzedCurrent] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [palette, setPalette] = useState(null);
  const [paletteSource, setPaletteSource] = useState('local-kmeans');
  const [insight, setInsight] = useState(null);
  const [videos, setVideos] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [health, setHealth] = useState(null);

  const [activeTheme, setActiveTheme] = useState(DEFAULT_THEME);
  const [selectedAccentIndex, setSelectedAccentIndex] = useState(null);
  const [bloomKey, setBloomKey] = useState(0);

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

  // Keep default theme before extraction; apply palette background + bloom motion once extracted
  useEffect(() => {
    if (palette && palette.length > 0) {
      const nextTheme = computeThemeFromPalette(palette, selectedAccentIndex);
      applyThemeToDocument(nextTheme);
      setActiveTheme(nextTheme);
      setBloomKey((k) => k + 1);
    } else {
      const base = resetDefaultTheme();
      setActiveTheme(base);
    }
  }, [palette, selectedAccentIndex]);

  const handleSaveSettings = (nextSettings) => {
    const saved = saveSettings(nextSettings);
    setSettings(saved);
  };

  const handleResetTheme = () => {
    setSelectedAccentIndex(null);
    const base = resetDefaultTheme();
    setActiveTheme(base);
  };

  const handleSelectThemeColor = (idx) => {
    setSelectedAccentIndex(idx);
  };

  const handleStagePhoto = (file) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    ++runIdRef.current;

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });
    setSelectedFile(file);
    setHasAnalyzedCurrent(false);
    setErrorMsg('');
    setWarnings([]);
    setPalette(null);
    setSelectedAccentIndex(null);
    setPaletteSource('local-kmeans');
    setInsight(null);
    setVideos(null);
    setIsPaletteLoading(false);
    setIsInsightLoading(false);
    setIsVideosLoading(false);
    setActiveView('capture');
  };

  const runAnalysis = async (file) => {
    if (!file) return;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const currentRunId = ++runIdRef.current;

    setHasAnalyzedCurrent(true);
    setErrorMsg('');
    setWarnings([]);
    setPalette(null);
    setSelectedAccentIndex(null);
    setPaletteSource('local-kmeans');
    setInsight(null);
    setVideos(null);
    setIsPaletteLoading(true);
    setIsInsightLoading(true);
    setIsVideosLoading(false);

    const isStale = () => runIdRef.current !== currentRunId || controller.signal.aborted;

    // Stage 1 (Fast preview): immediate RGB preview swatches + instant UI theme shift
    const previewPromise = fetchPreviewPalette(file, settings, controller.signal)
      .then((data) => {
        if (!isStale() && data?.palette?.length) {
          setPalette((prev) => prev || data.palette);
          setActiveView('palette');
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
      setSelectedAccentIndex(null);
      setPaletteSource(insightData.palette_source || 'volcengine-ark');
      setInsight(insightData.insight);
      setWarnings(insightData.warnings || []);
    } catch (err) {
      if (err.name === 'AbortError' || isStale()) return;
      setErrorMsg(err.message || '网络请求异常，请检查网络或在底部「设置」中确认 API 配置。');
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

  const handleStartAnalysis = () => {
    if (selectedFile) {
      runAnalysis(selectedFile);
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
      handleStagePhoto(sampleFile);
    } catch (err) {
      setErrorMsg(err.message || '示例图片读取失败。');
    }
  };

  const activeProfile = getActiveProfile(settings);
  const isImageScanning = isPaletteLoading && !palette;
  const totalDouyinCount = videos
    ? (videos.fashion?.length || 0) +
      (videos.nature?.length || 0) +
      (videos.design?.length || 0)
    : 0;

  return (
    <div className="app-bg-stage relative min-h-dvh flex flex-col overflow-x-hidden">
      <div className="paper-grain-overlay" aria-hidden="true" />

      {/* Animated ambient aura orbs derived from extracted companion colors */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 overflow-hidden transition-opacity duration-700 ${
          activeTheme.isDynamic ? 'opacity-100' : 'opacity-45'
        }`}
      >
        <div
          className="animate-aura-1 absolute -top-24 -left-20 h-96 w-96 rounded-full blur-3xl transition-colors duration-700"
          style={{ backgroundColor: 'var(--theme-orb-1)' }}
        />
        <div
          className="animate-aura-2 absolute top-1/3 -right-24 h-[28rem] w-[28rem] rounded-full blur-3xl transition-colors duration-700"
          style={{ backgroundColor: 'var(--theme-orb-2)' }}
        />
        <div
          className="animate-aura-3 absolute -bottom-24 left-1/4 h-80 w-80 rounded-full blur-3xl transition-colors duration-700"
          style={{ backgroundColor: 'var(--theme-orb-3)' }}
        />

        {/* Smooth radial bloom ripple whenever background color updates */}
        {activeTheme.isDynamic && bloomKey > 0 && (
          <div
            key={bloomKey}
            className="animate-color-bloom absolute top-1/3 left-1/2 h-[110vmax] w-[110vmax] rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(circle, var(--theme-canvas) 0%, var(--theme-orb-1) 48%, transparent 72%)',
            }}
          />
        )}
      </div>

      <header
        className="relative z-20 border-b backdrop-blur-md pt-[env(safe-area-inset-top)] theme-surface-transition"
        style={{
          backgroundColor: 'var(--theme-header-bg)',
          borderColor: 'var(--theme-header-border)',
        }}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg border shadow-2xs transition-colors duration-500"
              style={{
                backgroundColor: activeTheme.isDynamic ? 'var(--theme-surface)' : 'var(--theme-accent)',
                color: activeTheme.isDynamic ? 'var(--theme-accent)' : 'var(--theme-accent-ink)',
                borderColor: 'var(--theme-header-border)',
              }}
            >
              <Palette className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div>
              <h1
                className="font-serif text-lg sm:text-xl font-semibold tracking-tight leading-none transition-colors duration-500"
                style={{ color: 'var(--theme-bg-ink)' }}
              >
                ColorScene
              </h1>
              <p
                className="mt-0.5 text-[11px] transition-colors duration-500"
                style={{ color: 'var(--theme-bg-muted)' }}
              >
                火山方舟提色 · 动态背景色卡 · 抖音灵感
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeTheme.isDynamic && (
              <span
                id="active-theme-pill"
                className="animate-fade-up inline-flex items-center gap-1.5 rounded-full border border-stone-line bg-ivory px-2.5 py-1 text-[11px] font-medium text-ink shadow-xs"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-ink/15"
                  style={{ backgroundColor: 'var(--theme-canvas)' }}
                />
                <span className="max-w-[90px] truncate">{activeTheme.accentName}</span>
              </span>
            )}
            <span className="hidden sm:inline-flex items-center rounded-md border border-stone-line bg-ivory px-2.5 py-1 font-mono text-[11px] text-graphite">
              {health?.model || activeProfile.model}
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 pt-5 pb-28 sm:space-y-6 sm:px-6 sm:pt-7">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50/95 px-4 py-3 text-sm text-red-900 shadow-xs"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
            <span>{errorMsg}</span>
          </div>
        )}

        {warnings.length > 0 && activeView !== 'settings' && (
          <div
            role="status"
            className="space-y-1.5 rounded-xl border border-stone-line glass-card px-4 py-3 text-xs leading-relaxed text-graphite shadow-xs"
          >
            {warnings.map((warn, idx) => (
              <p key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
                <span>{warn}</span>
              </p>
            ))}
          </div>
        )}

        {/* VIEW 1: 取色 (Capture) */}
        {activeView === 'capture' && (
          <div className="space-y-5 animate-fade-up">
            <ImageUploader
              previewUrl={previewUrl}
              fileName={selectedFile?.name || ''}
              isLoading={isImageScanning}
              isAnalyzing={isInsightLoading}
              hasAnalyzed={hasAnalyzedCurrent}
              loadingStage="正在上传照片并启动异步色彩分析…"
              onSelectFile={handleStagePhoto}
              onStartAnalysis={handleStartAnalysis}
              onTrySample={handleTrySample}
            />

            {palette && (
              <div className="rounded-2xl border border-stone-line glass-card p-4 sm:p-5 shadow-[0_4px_20px_rgba(25,24,22,0.08)] theme-surface-transition">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-ink">
                    <Paintbrush className="h-4 w-4 text-terracotta" />
                    <span>
                      已将本次提取色卡自动应用为 App 背景色（{activeTheme.accentName}）
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveView('palette')}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium btn-theme-primary cursor-pointer"
                    >
                      <span>查看色卡与美学</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('douyin')}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink cursor-pointer"
                    >
                      <span>看抖音推荐</span>
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex h-7 w-full overflow-hidden rounded-lg border border-stone-line">
                  {palette.map((sw, idx) => (
                    <div
                      key={sw.hex + idx}
                      style={{
                        backgroundColor: `rgb(${sw.rgb.join(', ')})`,
                        flexGrow: Math.max(sw.percentage, 8),
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: 色卡与美学 (Palette & Insight) */}
        {activeView === 'palette' && (
          <div className="space-y-5 animate-fade-up">
            {!palette && !isInsightLoading ? (
              <div className="rounded-2xl border border-dashed border-stone-line bg-ivory px-6 py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-stone-line bg-paper text-terracotta">
                  <Palette className="h-5 w-5" />
                </div>
                <h2 className="mt-3 font-serif text-lg font-semibold text-ink">
                  还没有提取场景色卡
                </h2>
                <p className="mt-1.5 text-xs text-muted">
                  先去「取色」页面拍照、上传图片或体验示例实景图，提取完成后将自动应用为 App 主题色。
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('capture')}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-medium btn-theme-primary cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>前往取色页面</span>
                </button>
              </div>
            ) : (
              <>
                {previewUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-line bg-ivory p-3 shadow-2xs theme-surface-transition">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={previewUrl}
                        alt="当前场景缩略图"
                        className="h-12 w-16 shrink-0 rounded-lg object-cover border border-stone-line"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {insight?.palette_name || '当前场景取色中…'}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          点击下方任意色块底部可将整个 App 背景切换为该颜色
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveView('capture')}
                      className="shrink-0 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:border-terracotta/50 cursor-pointer"
                    >
                      换图取色
                    </button>
                  </div>
                )}

                {palette && (
                  <PaletteCard
                    palette={palette}
                    paletteSource={paletteSource}
                    isRefining={isInsightLoading}
                    insight={insight}
                    previewUrl={previewUrl}
                    activeAccentIndex={activeTheme.accentIndex ?? 0}
                    onSelectThemeColor={handleSelectThemeColor}
                  />
                )}

                {(isInsightLoading || insight) && (
                  <AiInsight
                    insight={insight}
                    isLoading={isInsightLoading}
                    modelName={health?.model || activeProfile.model}
                  />
                )}
              </>
            )}
          </div>
        )}

        {/* VIEW 3: 抖音推荐 (Douyin) */}
        {activeView === 'douyin' && (
          <div className="space-y-5 animate-fade-up">
            {!videos && !isVideosLoading && !isInsightLoading ? (
              <div className="rounded-2xl border border-dashed border-stone-line bg-ivory px-6 py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-stone-line bg-paper text-terracotta">
                  <Clapperboard className="h-5 w-5" />
                </div>
                <h2 className="mt-3 font-serif text-lg font-semibold text-ink">
                  等待生成抖音同色系推荐
                </h2>
                <p className="mt-1.5 text-xs text-muted">
                  提取场景色卡后，火山方舟将为你推荐时尚穿搭、自然风光与空间设计三栏抖音视频，支持一键跳抖音 App 或网页版。
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('capture')}
                  className="mt-5 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-medium btn-theme-primary cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>前往取色页面</span>
                </button>
              </div>
            ) : (
              <VideoFeed
                videos={videos}
                searchQueries={insight?.search_queries}
                isLoading={isVideosLoading}
                waitingForInsight={isInsightLoading && !insight}
              />
            )}
          </div>
        )}

        {/* VIEW 4: 设置 (Settings & Multi-API Manager) */}
        {activeView === 'settings' && (
          <SettingsPanel
            settings={settings}
            activeTheme={activeTheme}
            palette={palette}
            onSaveSettings={handleSaveSettings}
            onResetTheme={handleResetTheme}
          />
        )}

        {/* Subtle status footnote above bottom nav */}
        {health && (
          <p
            className="pt-2 text-center font-mono text-[10px] transition-colors duration-500"
            style={{ color: 'var(--theme-bg-muted)' }}
          >
            API: {health.status} · 当前配置: {health.profile_name || activeProfile.name} · 火山方舟:{' '}
            {health.ai_configured ? 'Ready' : 'Local Fallback'} · 抖音推荐:{' '}
            {health.douyin_provider === 'volcengine-ark' ? 'Ark Ready' : 'Fallback'}
          </p>
        )}
      </main>

      <BottomNav
        activeView={activeView}
        onSelectView={setActiveView}
        hasPalette={Boolean(palette?.length)}
        isInsightLoading={isInsightLoading}
        isVideosLoading={isVideosLoading}
        douyinCount={totalDouyinCount}
      />
    </div>
  );
}
