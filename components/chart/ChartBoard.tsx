import type { Palace, ZiweiChart } from '@/lib/ziwei/types';
import { PalaceTile } from '@/components/chart/PalaceTile';

// 地支在传统命盘上的固定位置（与数组顺序无关，按 palace.branch 定位）：
//   巳(5) 午(6) 未(7) 申(8)
//   辰(4)             酉(9)
//   卯(3)             戌(10)
//   寅(2) 丑(1) 子(0) 亥(11)
const branchPosition: Record<number, string> = {
  5: 'col-start-1 row-start-1',
  6: 'col-start-2 row-start-1',
  7: 'col-start-3 row-start-1',
  8: 'col-start-4 row-start-1',
  9: 'col-start-4 row-start-2',
  10: 'col-start-4 row-start-3',
  11: 'col-start-4 row-start-4',
  0: 'col-start-3 row-start-4',
  1: 'col-start-2 row-start-4',
  2: 'col-start-1 row-start-4',
  3: 'col-start-1 row-start-3',
  4: 'col-start-1 row-start-2',
};

export function ChartBoard({
  chart,
  selectedBranch,
  onSelectPalace,
}: {
  chart: ZiweiChart;
  selectedBranch: number | null;
  onSelectPalace: (palace: Palace) => void;
}) {
  const { birthInfo } = chart;
  const genderText = birthInfo.gender === 'male' ? '乾造 · 男' : '坤造 · 女';
  const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const solar = chart.solarTimeCorrection;

  return (
    <div className="panel min-w-[680px] !p-3">
      <div className="grid grid-cols-4 grid-rows-4 gap-2">
        {chart.palaces.map((palace, i) => (
          <div
            key={`${palace.branch}-${palace.name}`}
            className={`${branchPosition[palace.branch]} rise`}
            style={{ animationDelay: `${i * 28}ms` }}
          >
            <PalaceTile palace={palace} selected={selectedBranch === palace.branch} onSelect={() => onSelectPalace(palace)} />
          </div>
        ))}

        {/* 中宫 */}
        <div className="col-start-2 col-end-4 row-start-2 row-end-4 flex flex-col items-center justify-center rounded-lg border border-[var(--line-strong)] bg-[radial-gradient(130%_130%_at_50%_0%,rgba(52,228,207,0.14),rgba(7,10,20,0.7))] p-5 text-center shadow-[inset_0_0_40px_-20px_rgba(52,228,207,0.5)]">
          <div className="font-display text-3xl font-bold leading-none text-ink drop-shadow-[0_0_14px_rgba(52,228,207,0.4)]">命盘</div>
          {birthInfo.name && <div className="mt-3 text-sm text-ink">{birthInfo.name}</div>}
          <div className="mt-1 text-xs tracking-widest text-muted">{genderText}</div>
          <div className="my-3 h-px w-16 bg-gradient-to-r from-transparent via-[var(--line-strong)] to-transparent" />
          <div className="text-sm text-accent">{chart.wuxingJuName}</div>
          <div className="mt-1 text-xs text-muted">
            当前年龄 <span className="tnum text-ink">{chart.currentAge}</span>
          </div>
          {solar?.changed && (
            <div
              className="mt-2 rounded-md border border-line bg-[rgba(201,162,71,0.08)] px-2 py-1 text-[11px] leading-4 text-muted"
              title={`经度时差 ${solar.longitudeMinutes}min + 均时差 ${solar.eotMinutes}min`}
            >
              真太阳时校正 <span className="text-gold">{SHICHEN[solar.originalHour]}→{SHICHEN[solar.correctedHour]}时</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
