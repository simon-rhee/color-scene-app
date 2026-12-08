import { Compass, Layers, Loader2, Sparkles } from 'lucide-react';

export default function AiInsight({ insight, isLoading = false, modelName = '' }) {
  if (isLoading && !insight) {
    return (
      <section
        id="ai-insight-loading"
        aria-label="正在加载 AI 色彩美学解读"
        className="animate-fade-up rounded-2xl border border-stone-line bg-ivory p-5 sm:p-7 shadow-[0_1px_3px_rgba(25,24,22,0.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-line pb-4">
          <div className="flex items-center gap-2 text-xs font-medium text-terracotta">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>
              火山方舟 {modelName || 'doubao-seed-evolving'} 正在异步深度解析色值与美学氛围…
            </span>
          </div>
          <span className="rounded-md border border-stone-line bg-paper px-2.5 py-1 font-mono text-[11px] text-muted">
            ASYNC AI INSIGHT
          </span>
        </div>

        <div className="mt-5 space-y-3 animate-pulse">
          <div className="h-6 w-48 rounded-lg bg-stone-soft" />
          <div className="flex gap-2">
            <div className="h-6 w-20 rounded-full bg-stone-soft" />
            <div className="h-6 w-24 rounded-full bg-stone-soft" />
            <div className="h-6 w-20 rounded-full bg-stone-soft" />
          </div>
          <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-2">
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded bg-stone-soft" />
              <div className="h-3.5 w-5/6 rounded bg-stone-soft" />
              <div className="h-3.5 w-3/4 rounded bg-stone-soft" />
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded bg-stone-soft" />
              <div className="h-3.5 w-4/5 rounded bg-stone-soft" />
              <div className="h-3.5 w-2/3 rounded bg-stone-soft" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!insight) {
    return null;
  }

  const queries = insight.search_queries || {};

  return (
    <section
      aria-label="AI 色彩美学解读"
      className="animate-fade-up rounded-2xl border border-stone-line bg-ivory p-5 sm:p-7 shadow-[0_1px_3px_rgba(25,24,22,0.04)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-line pb-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-terracotta">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI AESTHETIC CRITIQUE</span>
          </div>
          <h2 className="mt-1 font-serif text-2xl sm:text-[26px] font-semibold tracking-tight text-ink">
            {insight.palette_name}
          </h2>
          {insight.palette_name_en && (
            <p className="mt-0.5 text-xs tracking-wide text-muted">
              {insight.palette_name_en}
            </p>
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-lg border border-stone-line bg-paper px-3 py-1.5 text-xs font-medium text-ink">
          <Layers className="h-3.5 w-3.5 text-terracotta" />
          <span>{insight.harmony_type}</span>
        </span>
      </div>

      {insight.mood_tags?.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="情绪氛围标签">
          {insight.mood_tags.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="rounded-full border border-stone-line bg-paper px-3 py-1 text-xs font-medium text-graphite"
            >
              # {tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
            光影与情绪解析
          </h3>
          <p className="mt-2 text-sm leading-7 text-ink/90">
            {insight.aesthetic_summary}
          </p>
        </div>

        <div className="border-t border-stone-line pt-4 md:border-t-0 md:border-l md:pl-5 md:pt-0">
          <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-muted">
            跨界搭配与比例建议
          </h3>
          <p className="mt-2 text-sm leading-7 text-ink/90">
            {insight.application_tips}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-stone-line pt-3.5 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1 font-medium text-graphite">
          <Compass className="h-3.5 w-3.5 text-terracotta" />
          <span>跨领域检索词</span>
        </span>
        <span className="font-mono">时尚: {queries.fashion}</span>
        <span className="font-mono">风光: {queries.nature}</span>
        <span className="font-mono">设计: {queries.design}</span>
      </div>
    </section>
  );
}
