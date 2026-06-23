/**
 * 运势 K 线（借鉴「人生K线」思路）。
 *
 * 把每一步大限抽象成一根「蜡烛」：依据该大限所在宫位（含对宫，三方四正的简化）
 * 的吉星 / 煞星 / 四化 / 庙陷，做**确定性、透明**的强弱打分，再映射为 0–100 的运势指数。
 *
 * 在大限「粗蜡烛」之下，每步大限再细分为 10 根**流年**蜡烛：流年命宫按流年地支
 * 在十二宫轮转，对其所落**本命宫位**的星曜（含对宫）同法打分。四化仍以本命年干为准、
 * 固定不动——**不**引入飞星派的流年四化叠加（见交接 §6 决策 #3），只是「命宫走到哪、
 * 看哪一宫的本命星」的更细一层。
 *
 * 这是启发式盘面强弱推演，并非「科学预测」——与项目一贯的诚实口径一致（见校准设计）。
 */

import type { Star, ZiweiChart } from '@/lib/ziwei/types';
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';

export interface FortuneCandle {
  startAge: number;
  endAge: number;
  midAge: number;
  open: number;
  high: number;
  low: number;
  close: number;
  score: number; // 原始强弱分（可正可负）
  up: boolean;
  palaceName: string;
  palaceBranch: number;
  isCurrent: boolean;
  /** 该大限内逐年细分的流年蜡烛（10 根） */
  flowYears: FlowYearCandle[];
}

export interface FlowYearCandle {
  age: number;
  year: number; // 公历年
  ganZhi: string; // 流年干支，如「甲子」
  open: number;
  high: number;
  low: number;
  close: number;
  score: number;
  up: boolean;
  /** 流年命宫所落的本命宫位 */
  palaceName: string;
  palaceBranch: number;
  isCurrent: boolean; // 是否当前年
}

export interface FortuneSeries {
  candles: FortuneCandle[];
  ageMin: number;
  ageMax: number;
  currentAge: number;
  /** 当前大限在 candles 中的下标（无则 -1），供 UI 默认展开 */
  currentDaXianIndex: number;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function scoreStar(star: Star): number {
  let s = 0;
  switch (star.type) {
    case 'lucky':
      s += 2 + (star.brightness === 'bright' ? 0.5 : 0);
      break;
    case 'major':
      s += star.brightness === 'bright' ? 1.2 : star.brightness === 'dim' ? -1.2 : 0.3;
      break;
    case 'sha':
      s += star.brightness === 'bright' ? -1.3 : -2;
      break;
    default:
      break;
  }
  if (star.siHua === '禄') s += 2;
  else if (star.siHua === '权') s += 1.4;
  else if (star.siHua === '科') s += 1;
  else if (star.siHua === '忌') s -= 2.2;
  return s;
}

function instability(stars: Star[]): number {
  const sha = stars.filter(s => s.type === 'sha').length;
  const ji = stars.filter(s => s.siHua === '忌').length;
  return clamp(3 + sha * 2.4 + ji * 2.4, 4, 18);
}

/** 原始分 → 0–100 运势指数 */
function toIndex(raw: number): number {
  return clamp(50 + raw * 6, 4, 96);
}

/** 某地支宫位（含对宫 0.4 权）的本命星原始强弱分 + 不稳定度 */
function scoreBranch(
  byBranch: Map<number, ZiweiChart['palaces'][number]>,
  branch: number,
): { raw: number; vol: number; palaceName: string; stars: Star[] } {
  const palace = byBranch.get(branch);
  const oppPalace = byBranch.get((branch + 6) % 12);
  const stars = palace?.stars ?? [];
  const oppStars = oppPalace?.stars ?? [];
  const raw =
    stars.reduce((sum, s) => sum + scoreStar(s), 0) +
    oppStars.reduce((sum, s) => sum + scoreStar(s), 0) * 0.4;
  return {
    raw,
    vol: instability(stars) * 0.7,
    palaceName: palace?.name ?? '',
    stars,
  };
}

/** 公历年 → 地支序号（子=0）：以 1984 甲子为锚 */
function yearBranchIndex(year: number): number {
  return ((year - 4) % 12 + 12) % 12;
}

/** 公历年 → 干支文案 */
function yearGanZhi(year: number): string {
  const stem = ((year - 4) % 10 + 10) % 10;
  const branch = yearBranchIndex(year);
  return `${STEMS[stem] ?? ''}${BRANCHES[branch] ?? ''}`;
}

/** 把某一步大限按公历年逐年展开为流年蜡烛（流年命宫→本命星打分） */
function buildFlowYears(
  byBranch: Map<number, ZiweiChart['palaces'][number]>,
  birthYear: number,
  currentAge: number,
  startAge: number,
  endAge: number,
  daXianOpen: number,
): FlowYearCandle[] {
  const out: FlowYearCandle[] = [];
  let prevClose = daXianOpen;
  for (let age = startAge; age <= endAge; age++) {
    const year = birthYear + age;
    const branch = yearBranchIndex(year);
    const { raw, vol, palaceName } = scoreBranch(byBranch, branch);
    const close = toIndex(raw);
    const open = prevClose;
    const high = clamp(Math.max(open, close) + vol, 4, 99);
    const low = clamp(Math.min(open, close) - vol, 1, 96);
    out.push({
      age,
      year,
      ganZhi: yearGanZhi(year),
      open,
      high,
      low,
      close,
      score: Number(raw.toFixed(1)),
      up: close >= open,
      palaceName,
      palaceBranch: branch,
      isCurrent: age === currentAge,
    });
    prevClose = close;
  }
  return out;
}

export function buildFortuneSeries(chart: ZiweiChart): FortuneSeries {
  const byBranch = new Map(chart.palaces.map(p => [p.branch, p]));
  const birthYear = chart.birthInfo.year;

  const candles: FortuneCandle[] = [];
  let prevClose = 50; // 出生基准

  chart.daXians.forEach((dx, i) => {
    const { raw, vol } = scoreBranch(byBranch, dx.palaceBranch);

    const close = toIndex(raw);
    const open = i === 0 ? clamp((close + 50) / 2, 4, 96) : prevClose;
    const high = clamp(Math.max(open, close) + vol, 4, 99);
    const low = clamp(Math.min(open, close) - vol, 1, 96);

    candles.push({
      startAge: dx.startAge,
      endAge: dx.endAge,
      midAge: Math.round((dx.startAge + dx.endAge) / 2),
      open,
      high,
      low,
      close,
      score: Number(raw.toFixed(1)),
      up: close >= open,
      palaceName: dx.palaceName,
      palaceBranch: dx.palaceBranch,
      isCurrent: chart.currentAge >= dx.startAge && chart.currentAge <= dx.endAge,
      flowYears: buildFlowYears(
        byBranch,
        birthYear,
        chart.currentAge,
        dx.startAge,
        dx.endAge,
        open,
      ),
    });
    prevClose = close;
  });

  const ageMin = candles.length ? candles[0].startAge : 0;
  const ageMax = candles.length ? candles[candles.length - 1].endAge : 0;
  const currentDaXianIndex = candles.findIndex(c => c.isCurrent);

  return { candles, ageMin, ageMax, currentAge: chart.currentAge, currentDaXianIndex };
}
