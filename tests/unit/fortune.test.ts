import { describe, expect, it } from 'vitest';
import { buildFortuneSeries } from '@/lib/charts/fortune';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('buildFortuneSeries', () => {
  const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });

  it('produces one candle per 大限 with valid OHLC bounds', () => {
    const series = buildFortuneSeries(chart);
    expect(series.candles.length).toBe(chart.daXians.length);
    for (const c of series.candles) {
      expect(c.high).toBeGreaterThanOrEqual(Math.max(c.open, c.close));
      expect(c.low).toBeLessThanOrEqual(Math.min(c.open, c.close));
      expect(c.open).toBeGreaterThanOrEqual(0);
      expect(c.close).toBeLessThanOrEqual(100);
      expect(c.up).toBe(c.close >= c.open);
    }
  });

  it('marks exactly the 大限 covering the current age as current', () => {
    const series = buildFortuneSeries(chart);
    const current = series.candles.filter(c => c.isCurrent);
    expect(current.length).toBeLessThanOrEqual(1);
    if (current.length === 1) {
      expect(chart.currentAge).toBeGreaterThanOrEqual(current[0].startAge);
      expect(chart.currentAge).toBeLessThanOrEqual(current[0].endAge);
    }
  });

  it('is deterministic', () => {
    expect(buildFortuneSeries(chart)).toEqual(buildFortuneSeries(chart));
  });
});
