import clsx from 'clsx';
import type { KeyNode, KeyNodeKind } from '@/lib/charts/keynodes';
import { IconClock } from '@/components/ui/icons';

const KIND_STYLE: Record<KeyNodeKind, { dot: string; tag: string; text: string }> = {
  turning: { dot: 'bg-amber', tag: '转折', text: 'text-amber' },
  opportunity: { dot: 'bg-up', tag: '机遇', text: 'text-up' },
  caution: { dot: 'bg-down', tag: '留意', text: 'text-down' },
  relationship: { dot: 'bg-[var(--star)]', tag: '感情', text: 'text-[var(--star)]' },
  move: { dot: 'bg-accent', tag: '驿动', text: 'text-accent' },
  health: { dot: 'bg-down', tag: '低谷', text: 'text-down' },
};

export function KeyNodes({ nodes, unknownTime }: { nodes: KeyNode[]; unknownTime: boolean }) {
  return (
    <section className="panel">
      <h2 className="panel-head">
        <IconClock />
        未来关键节点
      </h2>

      {unknownTime ? (
        <p className="mt-3 text-sm leading-6 text-muted">
          时辰未确定，未来节点依赖流年命宫位置（随时辰旋转）。请先在「命盘校准」里反推确定时辰，再查看。
        </p>
      ) : nodes.length === 0 ? (
        <p className="mt-3 text-sm leading-6 text-muted">未来十余年内没有特别突出的盘面节点（流年命宫无强四化/桃花/驿动/煞聚）。</p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {nodes.map(n => {
            const s = KIND_STYLE[n.kind];
            return (
              <li key={`${n.year}-${n.kind}`} className="flex gap-3 rounded-lg border border-line bg-[rgba(10,15,27,0.5)] p-2.5">
                <div className="flex w-14 shrink-0 flex-col items-center justify-center border-r border-line pr-2">
                  <span className="tnum text-sm font-semibold text-ink">{n.year}</span>
                  <span className="tnum text-[0.62rem] text-muted">约 {n.age} 岁</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={clsx('h-1.5 w-1.5 rounded-full', s.dot)} />
                    <span className={clsx('text-xs font-medium', s.text)}>{n.label}</span>
                    <span className="ml-auto rounded border border-line px-1.5 py-0.5 text-[0.6rem] text-muted">{s.tag}</span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">{n.rationale}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-3 text-[0.7rem] leading-5 text-muted">
        基于流年命宫行经的本命宫位与四化的<span className="text-accent">透明盘面推演</span>，非命运预测；时辰越准，节点越可信。
      </p>
    </section>
  );
}
