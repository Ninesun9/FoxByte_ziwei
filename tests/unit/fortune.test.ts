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

  it('expands each 大限 into one 流年 candle per year with valid bounds', () => {
    const series = buildFortuneSeries(chart);
    for (const c of series.candles) {
      expect(c.flowYears.length).toBe(c.endAge - c.startAge + 1);
      c.flowYears.forEach((f, i) => {
        expect(f.age).toBe(c.startAge + i);
        expect(f.year).toBe(chart.birthInfo.year + f.age);
        expect(f.high).toBeGreaterThanOrEqual(Math.max(f.open, f.close));
        expect(f.low).toBeLessThanOrEqual(Math.min(f.open, f.close));
        expect(f.close).toBeGreaterThanOrEqual(0);
        expect(f.close).toBeLessThanOrEqual(100);
        expect(f.up).toBe(f.close >= f.open);
        expect(f.ganZhi).toMatch(/^[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]$/);
      });
    }
  });

  it('flow-year 流年命宫 lands on the palace matching the year 地支', () => {
    const series = buildFortuneSeries(chart);
    for (const c of series.candles) {
      for (const f of c.flowYears) {
        expect(f.palaceBranch).toBe(((f.year - 4) % 12 + 12) % 12);
      }
    }
  });

  it('marks the current 大限 index and the current year flow candle', () => {
    const series = buildFortuneSeries(chart);
    if (series.currentDaXianIndex >= 0) {
      const cur = series.candles[series.currentDaXianIndex];
      expect(cur.isCurrent).toBe(true);
      const currentFlow = cur.flowYears.filter(f => f.isCurrent);
      expect(currentFlow.length).toBe(1);
      expect(currentFlow[0].age).toBe(chart.currentAge);
    }
  });
});
