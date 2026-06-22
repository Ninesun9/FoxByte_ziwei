/**
 * 运势 K 线（借鉴「人生K线」思路）。
 *
 * 把每一步大限抽象成一根「蜡烛」：依据该大限所在宫位（含对宫，三方四正的简化）
 * 的吉星 / 煞星 / 四化 / 庙陷，做**确定性、透明**的强弱打分，再映射为 0–100 的运势指数。
 * 这是启发式盘面强弱推演，并非「科学预测」——与项目一贯的诚实口径一致（见校准设计）。
 */

import type { Star, ZiweiChart } from '@/lib/ziwei/types';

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
}

export interface FortuneSeries {
  candles: FortuneCandle[];
  ageMin: number;
  ageMax: number;
  currentAge: number;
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

export function buildFortuneSeries(chart: ZiweiChart): FortuneSeries {
  const byBranch = new Map(chart.palaces.map(p => [p.branch, p]));

  const candles: FortuneCandle[] = [];
  let prevClose = 50; // 出生基准

  chart.daXians.forEach((dx, i) => {
    const palace = byBranch.get(dx.palaceBranch);
    const oppPalace = byBranch.get((dx.palaceBranch + 6) % 12);
    const stars = palace?.stars ?? [];
    const oppStars = oppPalace?.stars ?? [];

    const raw =
      stars.reduce((sum, s) => sum + scoreStar(s), 0) +
      oppStars.reduce((sum, s) => sum + scoreStar(s), 0) * 0.4;

    const close = toIndex(raw);
    const open = i === 0 ? clamp((close + 50) / 2, 4, 96) : prevClose;
    const vol = instability(stars) * 0.7;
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
    });
    prevClose = close;
  });

  const ageMin = candles.length ? candles[0].startAge : 0;
  const ageMax = candles.length ? candles[candles.length - 1].endAge : 0;

  return { candles, ageMin, ageMax, currentAge: chart.currentAge };
}
