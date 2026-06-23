/**
 * 时辰反推
 *
 * 时辰只扰动紫微盘：整圈宫位随命宫旋转。故同一公历年，
 * - 不同时辰会把「流年命宫」落到不同**宫位（主题）** → area（强迫选择主导领域）题判别；
 * - 不同时辰会让命宫所在宫逢不同**四化（方向）** → direction（上/下行）题判别。
 *
 * 反推问题集 = 在已活过的年份里，挑「12 时辰预测分歧最大」的若干年（信息量最高），
 * 用强迫选择 / 方向题去问。打分（scoring.ts）逐时辰评估其预测与回答的吻合度。
 *
 * 八字预测与时辰无关，对排序无判别力，故不进入反推问题集。
 */

import { generateChart } from '@/lib/ziwei/algorithm';
import {
  areaQuestion,
  directionQuestion,
  yearToBranch,
  PALACE_THEME,
  AREA_OPTIONS,
  DIRECTION_OPTIONS,
  type Probe,
  type ProbeKind,
} from './probes';
import { scoreHour, softmax, type CalibrationAnswerInput, type PredictionByYear, type YearPrediction } from './scoring';
import type { BirthInfo, ZiweiChart } from '@/lib/ziwei/types';

const MAX_PROBES = 10;
const MIN_HITS = 2;
const MIN_AGE = 6; // 跳过婴幼期（记忆不可靠）
const YEAR_GAP = 3; // 选中的探针之间至少隔几年，分散到一生

type BirthInput = Omit<BirthInfo, 'hour' | 'unknownTime'>;

const POS_SIHUA = new Set(['禄', '权', '科']);

/** 某宫的四化方向 */
function palacePolarity(stars: ZiweiChart['palaces'][number]['stars']): YearPrediction['polarity'] {
  let pos = 0;
  let neg = 0;
  for (const s of stars) {
    if (s.siHua && POS_SIHUA.has(s.siHua)) pos++;
    else if (s.siHua === '忌') neg++;
  }
  if (pos > neg) return 'positive';
  if (neg > pos) return 'negative';
  return 'neutral';
}

/** 某候选时辰下，逐年（出生年..当年）的盘面预测 */
export function yearPredictionsForHour(birth: BirthInput, hour: number): PredictionByYear {
  const chart = generateChart({ ...birth, hour, unknownTime: false });
  const byBranch = new Map(chart.palaces.map(p => [p.branch, p]));
  const birthYear = birth.year;
  const currentYear = birthYear + chart.currentAge;
  const out: PredictionByYear = new Map();
  for (let year = birthYear; year <= currentYear; year++) {
    const palace = byBranch.get(yearToBranch(year));
    if (!palace) continue;
    out.set(year, {
      theme: PALACE_THEME[palace.name] ?? null,
      polarity: palacePolarity(palace.stars),
    });
  }
  return out;
}

/** 基尼不纯度 1−Σpᵢ²：分布越均匀（时辰分歧越大）越高，区间 [0,1) */
function gini(counts: number[], total: number): number {
  if (total === 0) return 0;
  return 1 - counts.reduce((s, c) => s + (c / total) ** 2, 0);
}

interface Candidate {
  year: number;
  age: number;
  kind: Exclude<ProbeKind, 'binary'>;
  impurity: number; // 判别力（越大越好）
}

/**
 * 构造反推问题集：逐年统计 12 时辰的预测分歧，挑分歧最大（基尼最高）的若干年，
 * 用 area / direction 强迫选择题提问。选中项之间隔 ≥YEAR_GAP 年以分散一生。
 */
export function buildRectifyProbes(birth: BirthInput): Probe[] {
  const maps = Array.from({ length: 12 }, (_, h) => yearPredictionsForHour(birth, h));
  // 用任一时辰的预测覆盖范围确定年份窗（出生年..当年）
  const sample = maps.find(m => m.size > 0);
  if (!sample) return [];
  const years = [...sample.keys()].sort((a, b) => a - b);

  const candidates: Candidate[] = [];
  for (const year of years) {
    const age = year - birth.year + 1;
    if (age < MIN_AGE) continue;

    // area：12 时辰的「主题（含 null 桶）」分布
    const themeCounts = new Map<string, number>();
    // direction：pos / neg / neu 分布
    let pos = 0;
    let neg = 0;
    let neu = 0;
    for (const m of maps) {
      const pred = m.get(year);
      const tKey = pred?.theme ?? 'null';
      themeCounts.set(tKey, (themeCounts.get(tKey) ?? 0) + 1);
      const p = pred?.polarity ?? 'neutral';
      if (p === 'positive') pos++;
      else if (p === 'negative') neg++;
      else neu++;
    }

    const distinctThemes = [...themeCounts.keys()].filter(k => k !== 'null').length;
    if (distinctThemes >= 2) {
      candidates.push({ year, age, kind: 'area', impurity: gini([...themeCounts.values()], 12) });
    }
    if (pos >= 1 && neg >= 1) {
      candidates.push({ year, age, kind: 'direction', impurity: gini([pos, neg, neu], 12) });
    }
  }

  // 判别力降序；贪心选取，年份间隔 ≥YEAR_GAP，每年至多一题（取更强者）
  candidates.sort((a, b) => b.impurity - a.impurity || a.year - b.year);
  const picked: Candidate[] = [];
  for (const c of candidates) {
    if (picked.some(p => p.year === c.year)) continue;
    if (picked.some(p => Math.abs(p.year - c.year) < YEAR_GAP)) continue;
    picked.push(c);
    if (picked.length >= MAX_PROBES) break;
  }

  return picked
    .sort((a, b) => a.year - b.year)
    .map(c =>
      c.kind === 'area'
        ? {
            id: `rectify-area-${c.year}`,
            year: c.year,
            age: c.age,
            theme: 'turning' as const,
            polarity: 'neutral' as const,
            source: 'ziwei' as const,
            kind: 'area' as const,
            options: AREA_OPTIONS,
            rationale: `该年不同时辰会把流年命宫落到不同宫位（感情/事业/迁移/健康/财/家庭…），你选的主导领域用于反推时辰。`,
            question: areaQuestion(c.year, c.age),
          }
        : {
            id: `rectify-direction-${c.year}`,
            year: c.year,
            age: c.age,
            theme: 'turning' as const,
            polarity: 'neutral' as const,
            source: 'ziwei' as const,
            kind: 'direction' as const,
            options: DIRECTION_OPTIONS,
            rationale: `该年不同时辰会让命宫所在宫逢吉化（上行）或化忌（下行），你选的方向用于反推时辰。`,
            question: directionQuestion(c.year, c.age),
          },
    );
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

/** 一条回答是否带判别信息 */
function isInformative(a: CalibrationAnswerInput): boolean {
  const kind = a.kind ?? 'binary';
  if (kind === 'area') return Boolean(a.choice); // 含 'none'（负证据）
  if (kind === 'direction') return a.choice === 'up' || a.choice === 'down';
  return a.response === 'hit' || a.response === 'partial';
}

/** AI 从应期验证回答中抽取的结构化观测（某年发生了什么领域/方向的事）*/
export interface EventObservation {
  year: number;
  kind: 'area' | 'direction';
  value: string; // area: 主题值；direction: 'up'|'down'
}

const AREA_VALUES = new Set(['relationship', 'career', 'move', 'health', 'wealth', 'family']);

/** 把 AI 抽取的观测映射为打分输入，复用机械时辰反推 → 数值化时辰排名 */
export function rectifyFromObservations(birth: BirthInput, observations: EventObservation[]): RectifyResult {
  const birthYear = birth.year;
  const answers: CalibrationAnswerInput[] = [];
  for (const o of observations) {
    if (!Number.isFinite(o.year) || o.year < birthYear) continue;
    if (o.kind === 'area' && AREA_VALUES.has(o.value)) {
      answers.push({ year: o.year, theme: 'turning', kind: 'area', choice: o.value });
    } else if (o.kind === 'direction' && (o.value === 'up' || o.value === 'down')) {
      answers.push({ year: o.year, theme: 'turning', kind: 'direction', choice: o.value });
    }
  }
  return rectifyHour(birth, answers);
}

export function rectifyHour(birth: BirthInput, answers: CalibrationAnswerInput[]): RectifyResult {
  if (answers.filter(isInformative).length < MIN_HITS) {
    return { ranking: [], confidence: 'low', insufficient: true };
  }

  const scores = Array.from({ length: 12 }, (_, h) => scoreHour(answers, yearPredictionsForHour(birth, h)));
  const likelihoods = softmax(scores);
  const ranking = likelihoods
    .map((likelihood, hour) => ({ hour, likelihood }))
    .sort((a, b) => b.likelihood - a.likelihood);

  const margin = ranking[0].likelihood - ranking[1].likelihood;
  const confidence = margin > 0.25 ? 'high' : margin > 0.1 ? 'mid' : 'low';
  return { ranking, confidence };
}
