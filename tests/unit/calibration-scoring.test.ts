import { describe, expect, it } from 'vitest';
import { scoreHour, softmax, WEIGHTS, type CalibrationAnswerInput } from '@/lib/calibration/scoring';
import { buildRectifyProbes, predictionsForHour, rectifyHour } from '@/lib/calibration/rectify';

const birth = { year: 1988, month: 9, day: 3, gender: 'female' as const };

describe('scoreHour', () => {
  const predictions = [
    { year: 2010, theme: 'career' as const },
    { year: 2015, theme: 'relationship' as const },
  ];

  it('rewards exact hits and penalizes false positives', () => {
    expect(scoreHour([{ year: 2010, theme: 'career', response: 'hit' }], predictions)).toBe(WEIGHTS.hit);
    expect(scoreHour([{ year: 2010, theme: 'career', response: 'miss' }], predictions)).toBe(-WEIGHTS.falsePos);
  });

  it('gives partial credit for ±1 year theme matches and ignores unknown', () => {
    expect(scoreHour([{ year: 2011, theme: 'career', response: 'hit' }], predictions)).toBe(WEIGHTS.partial);
    expect(scoreHour([{ year: 2010, theme: 'career', response: 'unknown' }], predictions)).toBe(0);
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
  it('ranks the true hour first when answers come from its own chart', () => {
    const trueHour = 7;
    const answers: CalibrationAnswerInput[] = predictionsForHour(birth, trueHour).map(p => ({
      year: p.year,
      theme: p.theme,
      response: 'hit',
    }));
    const result = rectifyHour(birth, answers);
    expect(result.insufficient).toBeFalsy();
    expect(result.ranking[0].hour).toBe(trueHour);
  });

  it('reports insufficient when fewer than two events are confirmed', () => {
    const result = rectifyHour(birth, [{ year: 2010, theme: 'career', response: 'hit' }]);
    expect(result.insufficient).toBe(true);
  });
});

describe('buildRectifyProbes', () => {
  it('produces a bounded, year-sorted, non-leaking question set', () => {
    const probes = buildRectifyProbes(birth);
    expect(probes.length).toBeGreaterThan(0);
    expect(probes.length).toBeLessThanOrEqual(12);
    for (let i = 1; i < probes.length; i++) {
      expect(probes[i].year).toBeGreaterThanOrEqual(probes[i - 1].year);
    }
    for (const p of probes) expect(p.question).not.toMatch(/大限|大运|时辰|桃花|煞/);
  });
});
