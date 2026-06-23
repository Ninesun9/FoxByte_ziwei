import clsx from 'clsx';
import type { PeriodAnalysis } from '@/lib/charts/period-analysis';
import { IconSpark } from '@/components/ui/icons';

const TONE_STYLE: Record<PeriodAnalysis['tone'], string> = {
  旺: 'text-up border-up/40 bg-[rgba(73,197,140,0.1)]',
  平: 'text-gold border-line bg-[rgba(201,162,71,0.1)]',
  弱: 'text-down border-down/40 bg-[rgba(255,93,114,0.1)]',
};

export function PeriodAnalysisPanel({ analysis }: { analysis: PeriodAnalysis | null }) {
  return (
    <section className="panel">
      <h2 className="panel-head"><IconSpark />运程解析</h2>

      {!analysis ? (
        <p className="mt-3 text-sm leading-6 text-muted">点击上方运势K线中的某一步<span className="text-accent">大运</span>或某一根<span className="text-accent">流年</span>，查看该期解析。</p>
      ) : (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded border border-line px-1.5 py-0.5 text-[0.6rem] text-muted">{analysis.kind === 'daxian' ? '大运' : '流年'}</span>
            <h3 className="font-display text-base text-ink">{analysis.title}</h3>
            <span className={clsx('ml-auto rounded-md border px-2 py-0.5 text-xs', TONE_STYLE[analysis.tone])}>
              指数 {Math.round(analysis.index)} · 偏{analysis.tone}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted">{analysis.subtitle}：</span>
            {analysis.majors.length ? (
              analysis.majors.map(m => (
                <span key={m.name} className="chip">
                  {m.name}
                  {m.siHua && <span className="chip-sihua ml-0.5">化{m.siHua}</span>}
                </span>
              ))
            ) : (
              <span className="text-muted">空宫</span>
            )}
          </div>

          <ul className="space-y-1.5 border-t border-line pt-2.5">
            {analysis.bullets.map((b, i) => (
              <li key={i} className="flex gap-2 text-xs leading-5 text-inkdim">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent/70" />
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
