import { useRef, useState } from 'react';
import { ExternalLink, Film, Loader2, Pause, Play, Sparkles } from 'lucide-react';

const DOMAIN_TABS = [
  { id: 'fashion', label: '时尚穿搭', subtitle: 'Fashion & Styling' },
  { id: 'nature', label: '自然风光', subtitle: 'Nature & Landscape' },
  { id: 'design', label: '空间/平面设计', subtitle: 'Space & Graphic' },
];

function formatDuration(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function VideoCard({ item }) {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const handleTogglePlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleMouseEnter = async () => {
    const el = videoRef.current;
    if (!el || !el.paused) return;
    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      // Ignore autoplay restriction on hover
    }
  };

  const handleMouseLeave = () => {
    const el = videoRef.current;
    if (!el || el.paused) return;
    el.pause();
    setIsPlaying(false);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-stone-line bg-paper/50 transition hover:border-ink/35">
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="relative aspect-[4/3] w-full overflow-hidden bg-ink/5"
      >
        <video
          ref={videoRef}
          src={item.video_url}
          poster={item.image}
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="h-full w-full object-cover"
        />

        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? '暂停视频预览' : '播放视频预览'}
          className="absolute inset-0 flex items-center justify-center bg-ink/10 transition hover:bg-ink/20 cursor-pointer"
        >
          <span
            className={`flex h-11 w-11 items-center justify-center rounded-full border border-ivory/40 bg-ink/65 text-ivory backdrop-blur-xs transition ${
              isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-95'
            }`}
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" />
            )}
          </span>
        </button>

        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="rounded bg-ink/70 px-1.5 py-0.5 font-mono text-[10px] uppercase text-ivory">
            {item.quality || 'HD'}
          </span>
          {item.duration > 0 && (
            <span className="rounded bg-ink/70 px-1.5 py-0.5 font-mono text-[10px] text-ivory">
              {formatDuration(item.duration)}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 bg-ivory px-3 py-2.5 text-xs">
        <a
          href={item.author_url}
          target="_blank"
          rel="noopener noreferrer"
          className="truncate font-medium text-graphite hover:text-ink"
        >
          @{item.author_name}
        </a>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-terracotta hover:underline"
        >
          <span>Pexels</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </article>
  );
}

export default function VideoFeed({
  videos,
  searchQueries,
  isLoading = false,
  waitingForInsight = false,
  pexelsConfigured = true,
}) {
  const [activeTab, setActiveTab] = useState('fashion');

  if (!videos && !isLoading && !waitingForInsight) {
    return null;
  }

  const currentItems = videos?.[activeTab] || [];
  const activeQuery = searchQueries?.[activeTab] || '';

  return (
    <section
      aria-label="跨领域高清视频灵感流"
      className="animate-fade-up rounded-2xl border border-stone-line bg-ivory p-4 sm:p-6 shadow-[0_1px_3px_rgba(25,24,22,0.04)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            CROSS-DOMAIN INSPIRATION · PEXELS
          </span>
          <h2 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-ink">
            跨领域视觉视频灵感
          </h2>
        </div>

        {activeQuery ? (
          <span className="rounded-lg border border-stone-line bg-paper px-2.5 py-1 font-mono text-[11px] text-graphite">
            Query: {activeQuery}
          </span>
        ) : (
          (isLoading || waitingForInsight) && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-2.5 py-1 text-[11px] text-terracotta">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>{waitingForInsight ? '等待生成跨领域检索词…' : '正在并发检索 Pexels 视频…'}</span>
            </span>
          )
        )}
      </div>

      {/* 3-tab mobile-friendly switcher */}
      <div
        role="tablist"
        aria-label="灵感视频分类"
        className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-stone-line bg-paper p-1"
      >
        {DOMAIN_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const count = (videos?.[tab.id] || []).length;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-[42px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition cursor-pointer ${
                isActive
                  ? 'bg-ink text-ivory shadow-xs'
                  : 'text-graphite hover:bg-ivory/80 hover:text-ink'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {count > 0 && (
                <span
                  className={`font-mono text-[10px] ${
                    isActive ? 'text-ivory/75' : 'text-muted'
                  }`}
                >
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Async loading skeleton, video grid, or graceful empty state */}
      {isLoading || waitingForInsight ? (
        <div
          id="video-feed-loading"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 animate-pulse"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-stone-line bg-paper/70"
            >
              <div className="aspect-[4/3] w-full bg-stone-soft" />
              <div className="flex items-center justify-between bg-ivory px-3 py-3">
                <div className="h-3 w-24 rounded bg-stone-soft" />
                <div className="h-3 w-12 rounded bg-stone-soft" />
              </div>
            </div>
          ))}
        </div>
      ) : currentItems.length > 0 ? (
        <div
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {currentItems.map((item) => (
            <VideoCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-4 rounded-xl border border-dashed border-stone-line bg-paper/70 px-5 py-8 text-center"
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-stone-line bg-ivory text-muted">
            {pexelsConfigured ? (
              <Film className="h-4 w-4" />
            ) : (
              <Sparkles className="h-4 w-4 text-terracotta" />
            )}
          </div>
          <h3 className="mt-3 text-sm font-medium text-ink">
            {pexelsConfigured
              ? '当前关键词暂未匹配到高清视频'
              : '等待配置 Pexels API 密钥以加载联网视频'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted">
            {pexelsConfigured ? (
              <>
                检索词 <span className="font-mono text-graphite">{activeQuery}</span>{' '}
                暂无返回结果，可切换其他分类或更换场景图片重新取色匹配。
              </>
            ) : (
              <>
                在 <code className="font-mono text-graphite">backend/.env</code> 中填入{' '}
                <code className="font-mono text-graphite">PEXELS_API_KEY</code>{' '}
                后重启后端，即可在此三栏中实时浏览与该色卡契合的时尚穿搭、自然风光及空间平面设计高清视频。
              </>
            )}
          </p>
        </div>
      )}
    </section>
  );
}
