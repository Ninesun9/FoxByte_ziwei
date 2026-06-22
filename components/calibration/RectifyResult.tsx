'use client';

const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const CONFIDENCE_LABEL: Record<string, string> = { high: '高', mid: '中', low: '低' };

export interface Ranking {
  hour: number;
  likelihood: number;
}

export function RectifyResult({
  ranking,
  confidence,
  insufficient,
  adopting,
  onAdopt,
}: {
  ranking: Ranking[];
  confidence: 'high' | 'mid' | 'low';
  insufficient?: boolean;
  adopting: boolean;
  onAdopt: (hour: number) => void;
}) {
  if (insufficient) {
    return (
      <p className="text-sm text-muted">
        已确认事件过少，暂无法可靠区分时辰。请尽量多回答几条「是/部分」的问题再提交。
      </p>
    );
  }

  const confColor =
    confidence === 'high' ? 'text-jade border-jade/40 bg-[rgba(95,161,131,0.12)]'
    : confidence === 'mid' ? 'text-gold border-line bg-[rgba(201,162,71,0.1)]'
    : 'text-muted border-line bg-[rgba(139,133,151,0.08)]';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted">判别置信</span>
        <span className={`rounded-md border px-2 py-0.5 text-xs ${confColor}`}>{CONFIDENCE_LABEL[confidence]}</span>
        {confidence === 'low' && <span className="text-xs text-muted">区分度不足，仅供参考</span>}
      </div>
      <ul className="space-y-1.5">
        {ranking.slice(0, 6).map((r, i) => (
          <li key={r.hour} className="flex items-center gap-2.5 text-sm">
            <span className="w-12 shrink-0 text-muted">
              <span className="font-latin text-xs">{i + 1}</span> {SHICHEN[r.hour]}时
            </span>
            <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-[rgba(10,15,27,0.7)]">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold to-goldbright"
                style={{ width: `${Math.max(4, Math.round(r.likelihood * 100))}%` }}
              />
            </span>
            <span className="w-9 shrink-0 text-right font-latin text-xs text-muted">{(r.likelihood * 100).toFixed(0)}%</span>
            <button
              type="button"
              disabled={adopting}
              onClick={() => onAdopt(r.hour)}
              className="ml-1 shrink-0 rounded-md border border-line px-2 py-0.5 text-xs text-inkdim transition-colors hover:border-[var(--line-strong)] hover:text-goldbright disabled:opacity-60"
            >
              采用
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-5 text-muted">排序为透明加权的启发式判别，并非「科学定时辰」。采用某时辰将据此生成一张新命盘。</p>
    </div>
  );
}
