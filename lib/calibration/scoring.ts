/**
 * 时辰反推打分（纯函数，确定性，可单测）
 *
 * 透明加权启发式：用用户确认的事件，衡量某候选时辰盘面预测的吻合度。
 * 负证据（强预测某主题年却被用户否认）会扣分——只有可被证伪的预测才有判别力。
 */

import type { ProbeTheme } from './probes';

export type AnswerResponse = 'hit' | 'miss' | 'partial' | 'unknown';

export interface CalibrationAnswerInput {
  year: number;
  theme: ProbeTheme;
  response: AnswerResponse;
}

export interface Prediction {
  year: number;
  theme: ProbeTheme;
}

/** 权重常量（暂不暴露 UI）。falsePos 为负证据扣分。 */
export const WEIGHTS = { hit: 3, partial: 1, falsePos: 2 } as const;

export function scoreHour(answers: CalibrationAnswerInput[], predictions: Prediction[]): number {
  const exact = new Set(predictions.map(p => `${p.year}:${p.theme}`));
  const near = (a: CalibrationAnswerInput) =>
    predictions.some(p => p.theme === a.theme && Math.abs(p.year - a.year) <= 1);

  let score = 0;
  for (const a of answers) {
    if (a.response === 'unknown') continue;
    const isExact = exact.has(`${a.year}:${a.theme}`);
    if (a.response === 'hit') {
      score += isExact ? WEIGHTS.hit : near(a) ? WEIGHTS.partial : 0;
    } else if (a.response === 'partial') {
      score += isExact || near(a) ? WEIGHTS.partial : 0;
    } else if (a.response === 'miss') {
      score -= isExact ? WEIGHTS.falsePos : 0; // 负证据
    }
  }
  return score;
}

/** 数值稳定的 softmax，把分数转为相对似然 */
export function softmax(scores: number[]): number[] {
  const max = Math.max(...scores);
  const exps = scores.map(s => Math.exp(s - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map(e => e / sum);
}
