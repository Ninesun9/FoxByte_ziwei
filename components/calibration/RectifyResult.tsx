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

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm">
        <span>判别置信：</span>
        <span className="rounded bg-amber-50 px-2 py-0.5 text-gold">{CONFIDENCE_LABEL[confidence]}</span>
        {confidence === 'low' && <span className="text-xs text-muted">（区分度不足，结果仅供参考）</span>}
      </div>
      <ul className="space-y-1">
        {ranking.slice(0, 6).map((r, i) => (
          <li key={r.hour} className="flex items-center gap-2 text-sm">
            <span className="w-14 shrink-0">
              {i + 1}. {SHICHEN[r.hour]}时
            </span>
            <span className="h-2 rounded bg-gold" style={{ width: `${Math.round(r.likelihood * 140)}px` }} />
            <span className="w-12 shrink-0 text-right text-xs text-muted">{(r.likelihood * 100).toFixed(0)}%</span>
            <button
              type="button"
              disabled={adopting}
              onClick={() => onAdopt(r.hour)}
              className="ml-auto rounded border border-[var(--line)] px-2 py-0.5 text-xs hover:border-gold disabled:opacity-60"
            >
              采用
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">
        排序为透明加权的启发式判别，并非"科学定时辰"。采用某时辰将据此生成一张新命盘。
      </p>
    </div>
  );
}
