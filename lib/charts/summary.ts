import type { ZiweiChart } from '@/lib/ziwei/types';

export interface ChartSummary {
  mingGongName: string;
  mingGongStars: string[];
  shenGongName: string;
  wuxingJuName: string;
  currentDaXian: string | null;
}

export function buildChartSummary(chart: ZiweiChart): ChartSummary {
  const ming = chart.palaces.find(p => p.isMingGong);
  const shen = chart.palaces.find(p => p.isShenGong);
  const current = chart.daXians[chart.currentDaXianIndex];

  return {
    mingGongName: ming?.name ?? '命宫',
    mingGongStars: ming?.stars.filter(s => s.type === 'major').map(s => s.name) ?? [],
    shenGongName: shen?.name ?? '身宫',
    wuxingJuName: chart.wuxingJuName,
    currentDaXian: current ? `${current.startAge}-${current.endAge} ${current.palaceName}` : null,
  };
}
