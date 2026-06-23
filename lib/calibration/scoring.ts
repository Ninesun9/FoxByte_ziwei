/**
 * 时辰反推打分（纯函数，确定性，可单测）
 *
 * 透明加权启发式：用用户确认的事件，衡量某候选时辰盘面预测的吻合度。
 *
 * 判别力来源（时辰只扰动紫微盘，整圈宫位随命宫旋转）：
 * - area      : 同一年不同时辰把「流年命宫」落到不同宫位（主题不同）。用户选主导领域 →
 *               与该时辰预测一致 +；预测了别的领域却被否认 −（负证据）。
 * - direction : 同一年不同时辰让命宫所在宫逢吉化或化忌（方向不同）。上/下行选择同理。
 * - binary    : 是/否（主题校准沿用；判别力弱，仅 ±1 年同主题给分）。
 *
 * 只有可被证伪的预测才有判别力 —— 故强预测落空会扣分。
 */

import type { ProbeTheme, ProbeKind } from './probes';

export type AnswerResponse = 'hit' | 'miss' | 'partial' | 'unknown';

/** 某候选时辰下，某一年的盘面预测 */
export interface YearPrediction {
  theme: ProbeTheme | null; // 流年命宫所落主题宫（非主题宫为 null）
  polarity: 'positive' | 'negative' | 'neutral'; // 命宫所在宫四化方向
}

export interface CalibrationAnswerInput {
  year: number;
  theme: ProbeTheme; // binary 用；area/direction 仅作展示
  kind?: ProbeKind; // 缺省视为 binary（向后兼容）
  response?: AnswerResponse; // binary 作答
  choice?: string; // area: 主题值|'none'；direction: 'up'|'down'|'flat'
}

/** 权重常量（暂不暴露 UI）。falsePos 为负证据扣分。 */
export const WEIGHTS = { hit: 3, partial: 1, falsePos: 2 } as const;

export type PredictionByYear = Map<number, YearPrediction>;

function scoreArea(choice: string, theme: ProbeTheme | null): number {
  if (choice === 'none') {
    // 命宫未落主题宫 → 与「无事」一致；落了主题宫却被否认 → 负证据
    return theme === null ? WEIGHTS.partial : -WEIGHTS.falsePos;
  }
  if (theme === choice) return WEIGHTS.hit;
  if (theme !== null) return -WEIGHTS.falsePos; // 预测了别的领域 → 负证据
  return 0; // 该时辰对此年无主题预测
}

function scoreDirection(choice: string, pol: YearPrediction['polarity']): number {
  if (choice === 'up') return pol === 'positive' ? WEIGHTS.hit : pol === 'negative' ? -WEIGHTS.falsePos : 0;
  if (choice === 'down') return pol === 'negative' ? WEIGHTS.hit : pol === 'positive' ? -WEIGHTS.falsePos : 0;
  if (choice === 'flat') return pol === 'neutral' ? WEIGHTS.partial : 0;
  return 0;
}

function scoreBinary(a: CalibrationAnswerInput, pred: PredictionByYear): number {
  const sameTheme = (y: number) => pred.get(y)?.theme === a.theme;
  const isExact = sameTheme(a.year);
  const near = sameTheme(a.year - 1) || sameTheme(a.year + 1);
  if (a.response === 'hit') return isExact ? WEIGHTS.hit : near ? WEIGHTS.partial : 0;
  if (a.response === 'partial') return isExact || near ? WEIGHTS.partial : 0;
  if (a.response === 'miss') return isExact ? -WEIGHTS.falsePos : 0;
  return 0;
}

/** 用一组回答，对某候选时辰（其逐年预测 predByYear）打总分 */
export function scoreHour(answers: CalibrationAnswerInput[], predByYear: PredictionByYear): number {
  let score = 0;
  for (const a of answers) {
    const kind = a.kind ?? 'binary';
    const pred = predByYear.get(a.year);
    if (kind === 'area') {
      if (a.choice) score += scoreArea(a.choice, pred?.theme ?? null);
    } else if (kind === 'direction') {
      if (a.choice && pred) score += scoreDirection(a.choice, pred.polarity);
    } else {
      if (a.response && a.response !== 'unknown') score += scoreBinary(a, predByYear);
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
