/**
 * 时辰反推
 *
 * 时辰只扰动紫微盘（命宫/大限/流年宫随时辰旋转），故：
 * - 问题集 = 12 个候选时辰紫微预测的「判别性」(year,theme) 并集（被部分而非全部时辰预测）。
 * - 打分 = 用用户对这些问题的回答，逐时辰评估其紫微预测的吻合度（scoring.ts）。
 *
 * 八字预测与时辰无关，对排序无判别力，故不进入反推问题集。
 */

import { generateChart } from '@/lib/ziwei/algorithm';
import { buildBaziChart } from '@/lib/bazi/engine';
import { buildProbes, questionFor, type Probe, type ProbeTheme } from './probes';
import { scoreHour, softmax, type CalibrationAnswerInput, type Prediction } from './scoring';
import type { BirthInfo } from '@/lib/ziwei/types';

const MAX_PROBES = 12;
const MIN_HITS = 2;

type BirthInput = Omit<BirthInfo, 'hour' | 'unknownTime'>;

/** 某候选时辰下的紫微预测 (year,theme) 列表 */
export function predictionsForHour(birth: BirthInput, hour: number): Prediction[] {
  const full: BirthInfo = { ...birth, hour, unknownTime: false };
  const ziwei = generateChart(full);
  const bazi = buildBaziChart(full);
  return buildProbes(ziwei, bazi)
    .filter(p => p.source === 'ziwei')
    .map(p => ({ year: p.year, theme: p.theme }));
}

/**
 * 构造反推问题集：取 12 时辰紫微预测的判别性并集（被 1..11 个时辰预测者），
 * 按判别力（越接近半数越强）优先，截断后按年份排序展示。
 */
export function buildRectifyProbes(birth: BirthInput): Probe[] {
  const counts = new Map<string, { year: number; theme: ProbeTheme; n: number }>();
  for (let h = 0; h < 12; h++) {
    for (const p of predictionsForHour(birth, h)) {
      const key = `${p.year}:${p.theme}`;
      const e = counts.get(key) ?? { year: p.year, theme: p.theme, n: 0 };
      e.n += 1;
      counts.set(key, e);
    }
  }

  const discriminative = [...counts.values()].filter(e => e.n >= 1 && e.n <= 11);
  discriminative.sort((a, b) => Math.abs(a.n - 6) - Math.abs(b.n - 6) || a.year - b.year);

  return discriminative.slice(0, MAX_PROBES).sort((a, b) => a.year - b.year).map(e => {
    const age = e.year - birth.year + 1;
    return {
      id: `rectify-${e.theme}-${e.year}`,
      year: e.year,
      age,
      theme: e.theme,
      polarity: e.theme === 'health' ? 'negative' : 'neutral',
      source: 'ziwei',
      rationale: `该年在「${e.theme}」主题上能区分候选时辰（${e.n}/12 个时辰预测此事），故用于反推。`,
      question: questionFor(e.year, age, e.theme),
    };
  });
}

export interface RectifyRanking {
  hour: number;
  likelihood: number;
}

export interface RectifyResult {
  ranking: RectifyRanking[];
  confidence: 'high' | 'mid' | 'low';
  insufficient?: boolean;
}

export function rectifyHour(birth: BirthInput, answers: CalibrationAnswerInput[]): RectifyResult {
  const hits = answers.filter(a => a.response === 'hit' || a.response === 'partial').length;
  if (hits < MIN_HITS) {
    return { ranking: [], confidence: 'low', insufficient: true };
  }

  const scores = Array.from({ length: 12 }, (_, h) => scoreHour(answers, predictionsForHour(birth, h)));
  const likelihoods = softmax(scores);
  const ranking = likelihoods
    .map((likelihood, hour) => ({ hour, likelihood }))
    .sort((a, b) => b.likelihood - a.likelihood);

  const margin = ranking[0].likelihood - ranking[1].likelihood;
  const confidence = margin > 0.25 ? 'high' : margin > 0.1 ? 'mid' : 'low';
  return { ranking, confidence };
}
