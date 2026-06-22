import clsx from 'clsx';
import type { FortuneSeries } from '@/lib/charts/fortune';
import { IconCandles } from '@/components/ui/icons';

const W = 1040;
const H = 340;
const PAD = { l: 40, r: 16, t: 20, b: 40 };

export function FortuneChart({
  series,
  selectedBranch,
  onSelectBranch,
}: {
  series: FortuneSeries;
  selectedBranch?: number | null;
  onSelectBranch?: (branch: number) => void;
}) {
  const { candles } = series;
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const n = Math.max(candles.length, 1);
  const step = plotW / n;
  const bodyW = Math.min(34, step * 0.5);

  const y = (v: number) => PAD.t + (1 - v / 100) * plotH;
  const cx = (i: number) => PAD.l + step * (i + 0.5);

  const linePts = candles.map((c, i) => `${cx(i).toFixed(1)},${y(c.close).toFixed(1)}`).join(' ');
  const areaPts = `${PAD.l},${PAD.t + plotH} ${linePts} ${PAD.l + step * (n - 0.5)},${PAD.t + plotH}`;

  return (
    <section className="panel rise">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="panel-head">
          <IconCandles />
          运势走势 · 大限K线
        </h2>
        <div className="flex items-center gap-3 text-[0.68rem] text-muted">
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-up" />旺</span>
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-down" />弱</span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[680px]" role="img" aria-label="运势大限K线图">
          <defs>
            <linearGradient id="fortuneArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(52,228,207,0.28)" />
              <stop offset="100%" stopColor="rgba(52,228,207,0)" />
            </linearGradient>
            <filter id="fortuneGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* y gridlines */}
          {[0, 25, 50, 75, 100].map(v => (
            <g key={v}>
              <line x1={PAD.l} y1={y(v)} x2={W - PAD.r} y2={y(v)} stroke="rgba(120,190,255,0.08)" strokeWidth={1} />
              <text x={PAD.l - 7} y={y(v) + 3} textAnchor="end" className="tnum" fontSize="10" fill="var(--muted)">
                {v}
              </text>
            </g>
          ))}

          {/* fortune area + line */}
          <polygon points={areaPts} fill="url(#fortuneArea)" />
          <polyline
            points={linePts}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={1.6}
            strokeLinejoin="round"
            opacity={0.9}
            filter="url(#fortuneGlow)"
          />

          {/* candles */}
          {candles.map((c, i) => {
            const color = c.up ? 'var(--up)' : 'var(--down)';
            const bodyTop = y(Math.max(c.open, c.close));
            const bodyH = Math.max(2, Math.abs(y(c.open) - y(c.close)));
            const selected = selectedBranch === c.palaceBranch;
            return (
              <g
                key={`${c.startAge}-${c.palaceBranch}`}
                onClick={() => onSelectBranch?.(c.palaceBranch)}
                className={onSelectBranch ? 'cursor-pointer' : undefined}
              >
                <title>{`${c.startAge}–${c.endAge}岁 · ${c.palaceName} · 指数${Math.round(c.close)}`}</title>
                {c.isCurrent && (
                  <rect x={cx(i) - step / 2} y={PAD.t} width={step} height={plotH} fill="rgba(245,185,66,0.07)" />
                )}
                {/* wick */}
                <line x1={cx(i)} y1={y(c.high)} x2={cx(i)} y2={y(c.low)} stroke={color} strokeWidth={1.4} />
                {/* body */}
                <rect
                  x={cx(i) - bodyW / 2}
                  y={bodyTop}
                  width={bodyW}
                  height={bodyH}
                  rx={1.5}
                  fill={color}
                  opacity={selected ? 1 : 0.82}
                  stroke={selected ? 'var(--star)' : 'none'}
                  strokeWidth={selected ? 1.4 : 0}
                />
                {/* age label */}
                <text x={cx(i)} y={H - PAD.b + 16} textAnchor="middle" className="tnum" fontSize="10" fill="var(--muted)">
                  {c.startAge}
                </text>
                {/* palace label */}
                <text
                  x={cx(i)}
                  y={H - PAD.b + 30}
                  textAnchor="middle"
                  fontSize="10"
                  fill={c.isCurrent ? 'var(--amber)' : 'var(--muted)'}
                  opacity={0.85}
                >
                  {c.palaceName.replace('宫', '')}
                </text>
              </g>
            );
          })}

          {/* current age marker */}
          {candles.some(c => c.isCurrent) && (
            <text x={W - PAD.r} y={PAD.t + 2} textAnchor="end" className="tnum" fontSize="11" fill="var(--amber)">
              当前 {series.currentAge} 岁
            </text>
          )}
        </svg>
      </div>

      <p className="mt-2 text-[0.7rem] leading-5 text-muted">
        运势指数为<span className={clsx('text-accent')}>透明加权的盘面强弱推演</span>（吉星 / 煞星 / 四化 / 庙陷），按大限聚合，并非命运预测，仅供参照。点击某根可定位对应宫位。
      </p>
    </section>
  );
}
