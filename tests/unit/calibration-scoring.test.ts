import { describe, expect, it } from 'vitest';
import { scoreHour, softmax, WEIGHTS, type CalibrationAnswerInput, type PredictionByYear } from '@/lib/calibration/scoring';
import { buildRectifyProbes, yearPredictionsForHour, rectifyHour, rectifyFromObservations, type EventObservation } from '@/lib/calibration/rectify';

const birth = { year: 1988, month: 9, day: 3, gender: 'female' as const };

describe('scoreHour · area（强迫选择主导领域）', () => {
  const pred: PredictionByYear = new Map([[2010, { theme: 'career', polarity: 'neutral' }]]);

  it('rewards a matching area and penalizes a contradicting one', () => {
    expect(scoreHour([{ year: 2010, theme: 'turning', kind: 'area', choice: 'career' }], pred)).toBe(WEIGHTS.hit);
    expect(scoreHour([{ year: 2010, theme: 'turning', kind: 'area', choice: 'relationship' }], pred)).toBe(-WEIGHTS.falsePos);
  });

  it('treats "none" as negative evidence against an hour that predicted a salient theme', () => {
    expect(scoreHour([{ year: 2010, theme: 'turning', kind: 'area', choice: 'none' }], pred)).toBe(-WEIGHTS.falsePos);
    const blank: PredictionByYear = new Map([[2010, { theme: null, polarity: 'neutral' }]]);
    expect(scoreHour([{ year: 2010, theme: 'turning', kind: 'area', choice: 'none' }], blank)).toBe(WEIGHTS.partial);
  });
});

describe('scoreHour · direction（方向判别）', () => {
  const up: PredictionByYear = new Map([[2010, { theme: null, polarity: 'positive' }]]);
  it('rewards matching direction and penalizes the opposite', () => {
    expect(scoreHour([{ year: 2010, theme: 'turning', kind: 'direction', choice: 'up' }], up)).toBe(WEIGHTS.hit);
    expect(scoreHour([{ year: 2010, theme: 'turning', kind: 'direction', choice: 'down' }], up)).toBe(-WEIGHTS.falsePos);
  });
});

describe('softmax', () => {
  it('returns a normalized distribution', () => {
    const out = softmax([1, 2, 3]);
    expect(out.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(out[2]).toBeGreaterThan(out[0]);
  });
});

describe('rectifyHour (synthetic ground truth)', () => {
  it('ranks the true hour first when answers are drawn from its own chart', () => {
    const trueHour = 7;
    const preds = yearPredictionsForHour(birth, trueHour);
    const answers: CalibrationAnswerInput[] = [];
    for (const [year, p] of preds) {
      if (p.theme) answers.push({ year, theme: 'turning', kind: 'area', choice: p.theme });
      else if (p.polarity !== 'neutral') answers.push({ year, theme: 'turning', kind: 'direction', choice: p.polarity === 'positive' ? 'up' : 'down' });
    }
    const result = rectifyHour(birth, answers);
    expect(result.insufficient).toBeFalsy();
    expect(result.ranking[0].hour).toBe(trueHour);
  });

  it('reports insufficient when fewer than two informative answers', () => {
    const result = rectifyHour(birth, [{ year: 2010, theme: 'career', kind: 'area', choice: 'career' }]);
    expect(result.insufficient).toBe(true);
  });
});

describe('buildRectifyProbes', () => {
  const probes = buildRectifyProbes(birth);

  it('produces a bounded, year-sorted forced-choice set', () => {
    expect(probes.length).toBeGreaterThan(0);
    expect(probes.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < probes.length; i++) expect(probes[i].year).toBeGreaterThanOrEqual(probes[i - 1].year);
  });

  it('only emits area/direction probes, each with options, no leaking terms', () => {
    for (const p of probes) {
      expect(p.kind === 'area' || p.kind === 'direction').toBe(true);
      expect(p.options && p.options.length).toBeGreaterThan(0);
      expect(p.question).not.toMatch(/大限|大运|时辰|流年|命宫|桃花|煞|四化|化忌|冲/);
    }
  });
});

describe('rectifyFromObservations（应期验证回答 → 机械时辰排名 的融合）', () => {
  it('ranks the true hour first from observations drawn from its own chart', () => {
    const trueHour = 5;
    const preds = yearPredictionsForHour(birth, trueHour);
    const obs: EventObservation[] = [];
    for (const [year, p] of preds) {
      if (p.theme) obs.push({ year, kind: 'area', value: p.theme });
      else if (p.polarity !== 'neutral') obs.push({ year, kind: 'direction', value: p.polarity === 'positive' ? 'up' : 'down' });
    }
    const result = rectifyFromObservations(birth, obs);
    expect(result.insufficient).toBeFalsy();
    expect(result.ranking[0].hour).toBe(trueHour);
  });

  it('ignores malformed observations (bad value / pre-birth year)', () => {
    const obs: EventObservation[] = [
      { year: 1500, kind: 'area', value: 'career' }, // 出生前，忽略
      { year: 2010, kind: 'area', value: 'nonsense' }, // 非法领域，忽略
    ];
    const result = rectifyFromObservations(birth, obs);
    expect(result.insufficient).toBe(true); // 无有效观测
  });
});
