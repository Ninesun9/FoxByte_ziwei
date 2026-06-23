'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import type { FortuneSeries } from '@/lib/charts/fortune';
import type { PeriodSelection } from '@/lib/charts/period-analysis';
import { IconCandles } from '@/components/ui/icons';

const W = 1040;
// 上：大限带；下：流年带
const TOP = { t: 20, h: 168 };
const DIV = TOP.t + TOP.h + 26; // 分隔/标签基线
const BOT = { t: DIV + 14, h: 104 };
const H = BOT.t + BOT.h + 40;
const PAD = { l: 40, r: 16 };

export function FortuneChart({
  series,
  selectedBranch,
  selectedPeriod,
  onSelectBranch,
  onSelectPeriod,
}: {
  series: FortuneSeries;
  selectedBranch?: number | null;
  selectedPeriod?: PeriodSelection | null;
  onSelectBranch?: (branch: number) => void;
  onSelectPeriod?: (period: PeriodSelection) => void;
}) {
  const { candles } = series;
  const plotW = W - PAD.l - PAD.r;
  const n = Math.max(candles.length, 1);
  const step = plotW / n;
  const bodyW = Math.min(34, step * 0.5);

  // 默认展开当前大限（无则末限）
  const defaultIdx = series.currentDaXianIndex >= 0 ? series.currentDaXianIndex : candles.length - 1;
  const [expanded, setExpanded] = useState(defaultIdx);
  useEffect(() => {
    setExpanded(defaultIdx);
  }, [defaultIdx]);

  const yTop = (v: number) => TOP.t + (1 - v / 100) * TOP.h;
  const yBot = (v: number) => BOT.t + (1 - v / 100) * BOT.h;
  const cx = (i: number) => PAD.l + step * (i + 0.5);

  const linePts = candles.map((c, i) => `${cx(i).toFixed(1)},${yTop(c.close).toFixed(1)}`).join(' ');
  const areaPts = `${PAD.l},${TOP.t + TOP.h} ${linePts} ${PAD.l + step * (n - 0.5)},${TOP.t + TOP.h}`;

  const sel = expanded >= 0 && expanded < candles.length ? candles[expanded] : null;
  const flows = sel?.flowYears ?? [];
  const fn = Math.max(flows.length, 1);
  const fStep = plotW / fn;
  const fBodyW = Math.min(22, fStep * 0.5);
  const fcx = (i: number) => PAD.l + fStep * (i + 0.5);

  // 展开大限在上方带中的横向区间（用于高亮 + 连接括号）
  const bandX = expanded >= 0 ? PAD.l + step * expanded : 0;
  const bandW = step;

  return (
    <section className="panel rise">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="panel-head">
          <IconCandles />
          运势走势 · 大限K线 / 流年
        </h2>
        <div className="flex items-center gap-3 text-[0.68rem] text-muted">
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-up" />旺</span>
          <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-down" />弱</span>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[680px]" role="img" aria-label="运势大限K线与流年图">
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

          {/* ── 上：大限带 ── */}
          {[0, 50, 100].map(v => (
            <g key={`t${v}`}>
              <line x1={PAD.l} y1={yTop(v)} x2={W - PAD.r} y2={yTop(v)} stroke="rgba(120,190,255,0.08)" strokeWidth={1} />
              <text x={PAD.l - 7} y={yTop(v) + 3} textAnchor="end" className="tnum" fontSize="10" fill="var(--muted)">
                {v}
              </text>
            </g>
          ))}

          {/* 展开大限的高亮列 */}
          {sel && <rect x={bandX} y={TOP.t} width={bandW} height={TOP.h} fill="rgba(52,228,207,0.08)" />}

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

          {candles.map((c, i) => {
            const color = c.up ? 'var(--up)' : 'var(--down)';
            const bodyTop = yTop(Math.max(c.open, c.close));
            const bodyH = Math.max(2, Math.abs(yTop(c.open) - yTop(c.close)));
            const isExpanded = i === expanded;
            return (
              <g
                key={`${c.startAge}-${c.palaceBranch}`}
                onClick={() => {
                  setExpanded(i);
                  onSelectBranch?.(c.palaceBranch);
                  onSelectPeriod?.({ kind: 'daxian', index: i });
                }}
                className="cursor-pointer"
              >
                <title>{`${c.startAge}–${c.endAge}岁 · ${c.palaceName} · 指数${Math.round(c.close)}（点击展开流年/看解析）`}</title>
                {c.isCurrent && !isExpanded && (
                  <rect x={cx(i) - step / 2} y={TOP.t} width={step} height={TOP.h} fill="rgba(245,185,66,0.07)" />
                )}
                <line x1={cx(i)} y1={yTop(c.high)} x2={cx(i)} y2={yTop(c.low)} stroke={color} strokeWidth={1.4} />
                <rect
                  x={cx(i) - bodyW / 2}
                  y={bodyTop}
                  width={bodyW}
                  height={bodyH}
                  rx={1.5}
                  fill={color}
                  opacity={isExpanded ? 0.98 : 0.82}
                  stroke={isExpanded ? 'var(--accent)' : 'none'}
                  strokeWidth={isExpanded ? 1.4 : 0}
                />
                <text x={cx(i)} y={TOP.t + TOP.h + 16} textAnchor="middle" className="tnum" fontSize="10" fill="var(--muted)">
                  {c.startAge}
                </text>
                <text
                  x={cx(i)}
                  y={TOP.t + TOP.h + 30}
                  textAnchor="middle"
                  fontSize="10"
                  fill={isExpanded ? 'var(--accent)' : c.isCurrent ? 'var(--amber)' : 'var(--muted)'}
                  opacity={0.9}
                >
                  {c.palaceName.replace('宫', '')}
                </text>
              </g>
            );
          })}

          {candles.some(c => c.isCurrent) && (
            <text x={W - PAD.r} y={TOP.t + 2} textAnchor="end" className="tnum" fontSize="11" fill="var(--amber)">
              当前 {series.currentAge} 岁
            </text>
          )}

          {/* ── 连接括号：上带展开列 → 下带流年区 ── */}
          {sel && (
            <>
              <path
                d={`M${bandX},${TOP.t + TOP.h + 34} L${bandX},${DIV} L${PAD.l},${DIV} M${bandX + bandW},${TOP.t + TOP.h + 34} L${bandX + bandW},${DIV} L${W - PAD.r},${DIV}`}
                fill="none"
                stroke="rgba(52,228,207,0.35)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <text x={PAD.l} y={DIV - 5} fontSize="10.5" fill="var(--accent)">
                {sel.startAge}–{sel.endAge}岁 · {sel.palaceName} 大限内流年
              </text>
            </>
          )}

          {/* ── 下：流年带 ── */}
          {[0, 50, 100].map(v => (
            <line key={`b${v}`} x1={PAD.l} y1={yBot(v)} x2={W - PAD.r} y2={yBot(v)} stroke="rgba(120,190,255,0.06)" strokeWidth={1} />
          ))}

          {flows.map((f, i) => {
            const color = f.up ? 'var(--up)' : 'var(--down)';
            const bodyTop = yBot(Math.max(f.open, f.close));
            const bodyH = Math.max(2, Math.abs(yBot(f.open) - yBot(f.close)));
            const selected = selectedBranch === f.palaceBranch;
            const picked = selectedPeriod?.kind === 'liunian' && selectedPeriod.age === f.age;
            return (
              <g
                key={`${f.year}-${f.palaceBranch}`}
                onClick={() => {
                  onSelectBranch?.(f.palaceBranch);
                  onSelectPeriod?.({ kind: 'liunian', age: f.age });
                }}
                className="cursor-pointer"
              >
                <title>{`${f.year}年（${f.ganZhi}）· ${f.age}岁 · ${f.palaceName} · 指数${Math.round(f.close)}（点击看解析）`}</title>
                {(f.isCurrent || picked) && (
                  <rect x={fcx(i) - fStep / 2} y={BOT.t} width={fStep} height={BOT.h} fill={picked ? 'rgba(52,228,207,0.12)' : 'rgba(245,185,66,0.09)'} />
                )}
                <line x1={fcx(i)} y1={yBot(f.high)} x2={fcx(i)} y2={yBot(f.low)} stroke={color} strokeWidth={1.2} />
                <rect
                  x={fcx(i) - fBodyW / 2}
                  y={bodyTop}
                  width={fBodyW}
                  height={bodyH}
                  rx={1.5}
                  fill={color}
                  opacity={selected || picked ? 1 : 0.8}
                  stroke={picked ? 'var(--accent)' : selected ? 'var(--star)' : f.isCurrent ? 'var(--amber)' : 'none'}
                  strokeWidth={picked || selected || f.isCurrent ? 1.2 : 0}
                />
                <text x={fcx(i)} y={BOT.t + BOT.h + 14} textAnchor="middle" className="tnum" fontSize="9.5" fill="var(--muted)">
                  {f.age}
                </text>
                <text
                  x={fcx(i)}
                  y={BOT.t + BOT.h + 26}
                  textAnchor="middle"
                  fontSize="9"
                  fill={f.isCurrent ? 'var(--amber)' : 'var(--muted)'}
                  opacity={0.75}
                >
                  {f.ganZhi}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <p className="mt-2 text-[0.7rem] leading-5 text-muted">
        运势指数为<span className={clsx('text-accent')}>透明加权的盘面强弱推演</span>（吉星 / 煞星 / 四化 / 庙陷），并非命运预测，仅供参照。
        上为大限走势，<span className="text-accent">点击任一大限</span>展开下方该限十年的流年；流年命宫按地支轮转、仍取本命星打分（四化以本命年干为准、固定不动）。点击蜡烛可定位对应宫位。
      </p>
    </section>
  );
}
