import { Camera, Clapperboard, Palette, Settings } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'capture', label: '取色', icon: Camera },
  { id: 'palette', label: '色卡', icon: Palette },
  { id: 'douyin', label: '抖音', icon: Clapperboard },
  { id: 'settings', label: '设置', icon: Settings },
];

export default function BottomNav({
  activeView,
  onSelectView,
  hasPalette = false,
  isInsightLoading = false,
  isVideosLoading = false,
  douyinCount = 0,
}) {
  return (
    <nav
      id="bottom-nav"
      aria-label="底部功能菜单栏"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-line bg-ivory/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] theme-surface-transition shadow-[0_-2px_12px_rgba(25,24,22,0.06)]"
    >
      <div className="mx-auto grid max-w-4xl grid-cols-4 px-2 py-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;

          let badge = null;
          if (item.id === 'palette') {
            if (isInsightLoading) {
              badge = (
                <span
                  aria-label="AI 精修中"
                  className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-terracotta animate-pulse"
                />
              );
            } else if (hasPalette) {
              badge = (
                <span className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-terracotta" />
              );
            }
          } else if (item.id === 'douyin') {
            if (isVideosLoading) {
              badge = (
                <span
                  aria-label="推荐生成中"
                  className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-terracotta animate-pulse"
                />
              );
            } else if (douyinCount > 0) {
              badge = (
                <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9px] font-semibold btn-theme-primary">
                  {douyinCount}
                </span>
              );
            }
          }

          return (
            <button
              key={item.id}
              id={`nav-${item.id}`}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition cursor-pointer ${
                isActive
                  ? 'text-terracotta'
                  : 'text-graphite hover:text-ink'
              }`}
            >
              <span
                className="relative flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-300"
                style={
                  isActive
                    ? { backgroundColor: 'var(--theme-accent-soft)' }
                    : undefined
                }
              >
                <Icon
                  className="h-[18px] w-[18px]"
                  strokeWidth={isActive ? 2.2 : 1.75}
                />
                {badge}
              </span>
              <span className={isActive ? 'font-semibold' : ''}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
