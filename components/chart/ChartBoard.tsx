import type { Palace, ZiweiChart } from '@/lib/ziwei/types';
import { PalaceTile } from '@/components/chart/PalaceTile';

const palacePositions = [
  'col-start-1 row-start-1',
  'col-start-2 row-start-1',
  'col-start-3 row-start-1',
  'col-start-4 row-start-1',
  'col-start-4 row-start-2',
  'col-start-4 row-start-3',
  'col-start-4 row-start-4',
  'col-start-3 row-start-4',
  'col-start-2 row-start-4',
  'col-start-1 row-start-4',
  'col-start-1 row-start-3',
  'col-start-1 row-start-2',
];

export function ChartBoard({
  chart,
  selectedBranch,
  onSelectPalace,
}: {
  chart: ZiweiChart;
  selectedBranch: number | null;
  onSelectPalace: (palace: Palace) => void;
}) {
  return (
    <div className="grid min-w-[680px] grid-cols-4 grid-rows-4 gap-2 rounded-lg border border-[var(--line)] bg-[var(--panel)] p-3">
      {chart.palaces.map((palace, index) => (
        <div key={`${palace.branch}-${palace.name}`} className={palacePositions[index]}>
          <PalaceTile palace={palace} selected={selectedBranch === palace.branch} onSelect={() => onSelectPalace(palace)} />
        </div>
      ))}
      <div className="col-start-2 col-end-4 row-start-2 row-end-4 flex flex-col items-center justify-center rounded-md border border-dashed border-gold bg-amber-50 p-4 text-center">
        <div className="text-lg font-semibold">命盘</div>
        <div className="mt-2 text-sm text-muted">{chart.wuxingJuName}</div>
        <div className="mt-1 text-xs text-muted">当前年龄 {chart.currentAge}</div>
      </div>
    </div>
  );
}
