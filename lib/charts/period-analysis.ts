/**
 * 大运 / 流年 单期解析（纯函数，确定性）
 *
 * 点击运势K线的某一步大限或某一年流年时，给出该期的结构化解析：
 * 命宫所落本命宫位、主星、四化、煞星、对宫拱照、运势指数与口径化的要点。
 *
 * 立场同项目其余部分：四化以本命年干为准、固定不动（倪海厦《天纪》体系），
 * 流年命宫按地支轮转、仍取本命星——透明盘面推演，非命运预测。
 */

import type { ZiweiChart, Star } from '@/lib/ziwei/types';
import type { FortuneSeries } from '@/lib/charts/fortune';

export type PeriodSelection =
  | { kind: 'daxian'; index: number }
  | { kind: 'liunian'; age: number };

export interface PeriodAnalysis {
  kind: 'daxian' | 'liunian';
  title: string; // 「31–40岁 大运」或「2026 丙午年 · 27岁」
  subtitle: string; // 命宫所落宫位
  palaceName: string;
  branch: number;
  majors: { name: string; brightness?: string; siHua?: string }[];
  index: number; // 运势指数 0–100
  tone: '旺' | '平' | '弱';
  bullets: string[]; // 解析要点
}

const SHA_STARS = new Set(['擎羊', '陀罗', '火星', '铃星', '地空', '地劫']);
const POS_SIHUA = new Set(['禄', '权', '科']);

function toneOf(index: number): '旺' | '平' | '弱' {
  return index >= 60 ? '旺' : index >= 45 ? '平' : '弱';
}

function brightnessText(b?: string): string {
  return b === 'bright' ? '（庙旺）' : b === 'dim' ? '（落陷）' : '';
}

function describePalace(
  chart: ZiweiChart,
  branch: number,
  palaceName: string,
  index: number,
): { majors: PeriodAnalysis['majors']; bullets: string[] } {
  const byBranch = new Map(chart.palaces.map(p => [p.branch, p]));
  const palace = byBranch.get(branch);
  const stars: Star[] = palace?.stars ?? [];
  const majorStars = stars.filter(s => s.type === 'major');
  const majors = majorStars.map(s => ({ name: s.name, brightness: s.brightness, siHua: s.siHua }));

  const bullets: string[] = [];

  if (majorStars.length) {
    bullets.push(`命宫行经${palaceName}，坐${majorStars.map(s => `${s.name}${brightnessText(s.brightness)}`).join('、')}。`);
  } else {
    const opp = byBranch.get((branch + 6) % 12);
    const borrowed = opp?.stars.filter(s => s.type === 'major').map(s => s.name) ?? [];
    bullets.push(`命宫行经${palaceName}（空宫${borrowed.length ? `，借对宫${opp?.name}之${borrowed.join('、')}` : ''}）。`);
  }

  const pos = stars.filter(s => s.siHua && POS_SIHUA.has(s.siHua));
  for (const s of pos) {
    bullets.push(`逢${s.name}化${s.siHua}（吉化），该方面较有进展、机遇或受肯定。`);
  }
  const ji = stars.filter(s => s.siHua === '忌');
  for (const s of ji) {
    bullets.push(`逢${s.name}化忌，该方面易有阻滞、操心或反复，宜稳守。`);
  }

  const sha = stars.filter(s => SHA_STARS.has(s.name));
  if (sha.length) {
    bullets.push(`会${sha.map(s => s.name).join('、')}等${sha.length >= 2 ? '数' : ''}煞，宜防压力、口舌、健康或意外。`);
  }

  const lucky = stars.filter(s => s.type === 'lucky').map(s => s.name).slice(0, 4);
  if (lucky.length) {
    bullets.push(`另有${lucky.join('、')}等吉星同度/拱照，可助化解、得贵人。`);
  }

  const opp = byBranch.get((branch + 6) % 12);
  if (opp) {
    const oppMajors = opp.stars.filter(s => s.type === 'major').map(s => s.name);
    bullets.push(`对宫${opp.name}（${oppMajors.length ? oppMajors.join('、') : '空宫'}）三方拱照，与本宫合看。`);
  }

  bullets.push(`运势指数 ${Math.round(index)}（偏${toneOf(index)}）——透明加权推演，仅供参照，非命运预测。`);

  return { majors, bullets };
}

export function analyzePeriod(chart: ZiweiChart, fortune: FortuneSeries, sel: PeriodSelection): PeriodAnalysis | null {
  if (sel.kind === 'daxian') {
    const candle = fortune.candles[sel.index];
    if (!candle) return null;
    const { majors, bullets } = describePalace(chart, candle.palaceBranch, candle.palaceName, candle.close);
    return {
      kind: 'daxian',
      title: `${candle.startAge}–${candle.endAge}岁 大运`,
      subtitle: `${candle.palaceName}大限`,
      palaceName: candle.palaceName,
      branch: candle.palaceBranch,
      majors,
      index: candle.close,
      tone: toneOf(candle.close),
      bullets,
    };
  }

  // 流年：在所属大限内找到该年蜡烛
  for (const candle of fortune.candles) {
    const fy = candle.flowYears.find(f => f.age === sel.age);
    if (!fy) continue;
    const { majors, bullets } = describePalace(chart, fy.palaceBranch, fy.palaceName, fy.close);
    return {
      kind: 'liunian',
      title: `${fy.year} ${fy.ganZhi}年 · ${fy.age}岁`,
      subtitle: `${fy.palaceName}（流年命宫）`,
      palaceName: fy.palaceName,
      branch: fy.palaceBranch,
      majors,
      index: fy.close,
      tone: toneOf(fy.close),
      bullets,
    };
  }
  return null;
}
