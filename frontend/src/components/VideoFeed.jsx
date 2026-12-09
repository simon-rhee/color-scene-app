import { useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Globe,
  Hash,
  Loader2,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { openInDouyinApp, openInDouyinWeb } from '../services/colorSceneApi.js';

const DOMAIN_TABS = [
  { id: 'fashion', label: '时尚穿搭', subtitle: 'Fashion & OOTD' },
  { id: 'nature', label: '自然风光', subtitle: 'Nature & Travel' },
  { id: 'design', label: '空间/平面设计', subtitle: 'Space & Visual' },
];

async function copyText(text) {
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
  return 'var(--theme-accent)';
}

function DouyinCard({ item, onStatusTip }) {
  const [copiedKey, setCopiedKey] = useState(false);

  const handleCopyKeyword = async (text) => {
    try {
      await copyText(text);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 1600);
    } catch {
      // Ignore clipboard failures gracefully
    }
  };

  const handleOpenApp = async () => {
    const res = await openInDouyinApp(item.search_keyword, item.douyin_url);
    if (res?.fallbackWeb && onStatusTip) {
      onStatusTip('未检测到手机抖音 App，已为你打开抖音网页版');
    }
  };

  const handleOpenWeb = async () => {
    await openInDouyinWeb(item.douyin_url);
  };

  const accentCss = toRgbCss(item.accent_rgb);

  return (
    <article
      id={`douyin-card-${item.id}`}
      className="flex flex-col justify-between overflow-hidden rounded-xl border border-stone-line bg-paper/60 transition hover:border-terracotta/60 hover:shadow-[0_2px_10px_rgba(25,24,22,0.06)] theme-surface-transition"
    >
      <div>
        {/* Color-matched top RGB band */}
        <div
          style={{ backgroundColor: accentCss }}
          className="h-2 w-full"
          aria-hidden="true"
        />

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-stone-line bg-ivory px-2 py-0.5 text-[10px] font-medium text-graphite">
              <Clapperboard className="h-3 w-3 text-terracotta" />
              <span>{item.is_live_link ? '抖音联网直达' : '火山方舟 · 抖音灵感'}</span>
            </span>

            <span
              className="h-3.5 w-3.5 rounded-full border border-stone-line shadow-2xs"
              style={{ backgroundColor: accentCss }}
              title={`关联主色 ${accentCss}`}
            />
          </div>

          <h3 className="mt-2.5 font-serif text-[15px] font-semibold leading-snug text-ink">
            {item.title}
          </h3>

          <p className="mt-2 text-xs leading-relaxed text-graphite">
            {item.summary}
          </p>

          {item.style_tip && (
            <div className="mt-3 rounded-lg border border-stone-line bg-ivory/90 px-3 py-2 text-[11px] leading-relaxed text-graphite">
              <span className="font-semibold text-terracotta">视觉看点：</span>
              <span>{item.style_tip}</span>
            </div>
          )}

          {item.hashtags?.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {item.hashtags.map((tag, idx) => (
                <button
                  key={`${tag}-${idx}`}
                  type="button"
                  onClick={() => handleCopyKeyword(tag)}
                  title={`点击复制话题 ${tag}`}
                  className="inline-flex items-center gap-0.5 rounded-full border border-stone-line bg-ivory px-2 py-0.5 text-[11px] text-graphite transition hover:border-terracotta/50 hover:text-ink cursor-pointer"
                >
                  <Hash className="h-2.5 w-2.5 text-muted" />
                  <span>{tag.replace(/^#/, '')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dual Jump Actions: Douyin Mobile App + Douyin Web + Copy */}
      <div className="border-t border-stone-line bg-ivory px-3 py-2.5 space-y-2">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleOpenApp}
            className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium btn-theme-primary cursor-pointer"
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>抖音 App</span>
          </button>

          <button
            type="button"
            onClick={handleOpenWeb}
            className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-stone-line bg-paper px-2.5 py-1.5 text-[11px] font-medium text-ink transition hover:border-terracotta/60 cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-graphite" />
            <span>网页版</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleCopyKeyword(item.search_keyword)}
          className="flex w-full min-h-[28px] items-center justify-center gap-1 rounded-lg bg-paper/70 px-2 py-1 text-[11px] text-graphite transition hover:bg-stone-soft/70 hover:text-ink cursor-pointer"
        >
          {copiedKey ? (
            <>
              <Check className="h-3 w-3 text-emerald-700" />
              <span>已复制搜索词「{item.search_keyword}」</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3 text-muted" />
              <span className="truncate">复制词：{item.search_keyword}</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}

export default function VideoFeed({
  videos,
  searchQueries,
  isLoading = false,
  waitingForInsight = false,
}) {
  const [activeTab, setActiveTab] = useState('fashion');
  const [statusTip, setStatusTip] = useState('');

  const showTip = (msg) => {
    setStatusTip(msg);
    window.setTimeout(() => setStatusTip(''), 2600);
  };

  if (!videos && !isLoading && !waitingForInsight) {
    return null;
  }

  const currentItems = videos?.[activeTab] || [];
  const activeQuery = searchQueries?.[activeTab] || '';
  const directDouyinSearchUrl = activeQuery
    ? `https://www.douyin.com/search/${encodeURIComponent(activeQuery)}`
    : '';

  return (
    <section
      aria-label="抖音跨领域内容推荐"
      className="animate-fade-up rounded-2xl border border-stone-line bg-ivory p-4 sm:p-6 shadow-[0_1px_3px_rgba(25,24,22,0.04)] theme-surface-transition"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
            DOUYIN INSPIRATION · VOLCENGINE ARK
          </span>
          <h2 className="mt-0.5 font-serif text-lg sm:text-xl font-semibold text-ink">
            抖音同色系内容推荐
          </h2>
        </div>

        {activeQuery ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={async () => {
                const res = await openInDouyinApp(activeQuery, directDouyinSearchUrl);
                if (res?.fallbackWeb) showTip('未检测到抖音 App，已打开网页版');
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium btn-theme-primary cursor-pointer"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>App 搜：{activeQuery}</span>
            </button>
            <button
              type="button"
              onClick={() => openInDouyinWeb(directDouyinSearchUrl)}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-line bg-paper px-2.5 py-1.5 text-[11px] font-medium text-ink hover:border-terracotta/50 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 text-graphite" />
              <span>网页版</span>
            </button>
          </div>
        ) : (
          (isLoading || waitingForInsight) && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-2.5 py-1 text-[11px] text-terracotta">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>
                {waitingForInsight
                  ? '等待提色完成后生成抖音推荐…'
                  : '火山方舟正在生成抖音三领域推荐内容…'}
              </span>
            </span>
          )
        )}
      </div>

      {statusTip && (
        <div
          role="status"
          className="mt-3 rounded-lg border border-stone-line bg-paper px-3 py-2 text-xs text-graphite"
        >
          {statusTip}
        </div>
      )}

      {/* 3-tab mobile-friendly switcher */}
      <div
        role="tablist"
        aria-label="抖音推荐内容分类"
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
                  ? 'btn-theme-primary shadow-xs'
                  : 'text-graphite hover:bg-ivory/80 hover:text-ink'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              {count > 0 && (
                <span className={`font-mono text-[10px] ${isActive ? 'opacity-80' : 'text-muted'}`}>
                  ({count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Async loading skeleton, Douyin cards, or empty fallback */}
      {isLoading || waitingForInsight ? (
        <div
          id="video-feed-loading"
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3 animate-pulse"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-stone-line bg-paper/70 p-4 space-y-3"
            >
              <div className="h-3 w-24 rounded bg-stone-soft" />
              <div className="h-5 w-4/5 rounded bg-stone-soft" />
              <div className="space-y-1.5">
                <div className="h-3 w-full rounded bg-stone-soft" />
                <div className="h-3 w-5/6 rounded bg-stone-soft" />
              </div>
              <div className="flex gap-1.5 pt-1">
                <div className="h-5 w-16 rounded-full bg-stone-soft" />
                <div className="h-5 w-16 rounded-full bg-stone-soft" />
              </div>
            </div>
          ))}
        </div>
      ) : currentItems.length > 0 ? (
        <div
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3"
        >
          {currentItems.map((item) => (
            <DouyinCard key={item.id} item={item} onStatusTip={showTip} />
          ))}
        </div>
      ) : (
        <div
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mt-4 rounded-xl border border-dashed border-stone-line bg-paper/70 px-5 py-8 text-center"
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-stone-line bg-ivory text-terracotta">
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="mt-3 text-sm font-medium text-ink">
            当前分类暂无抖音推荐内容
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted">
            请尝试切换其他分类，或点击上方按钮直接前往抖音 App / 网页版检索该色调灵感。
          </p>
        </div>
      )}
    </section>
  );
}
