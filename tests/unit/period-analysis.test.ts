import { describe, expect, it } from 'vitest';
import { analyzePeriod } from '@/lib/charts/period-analysis';
import { buildFortuneSeries } from '@/lib/charts/fortune';
import { generateChart } from '@/lib/ziwei/algorithm';

const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });
const fortune = buildFortuneSeries(chart);

describe('analyzePeriod', () => {
  it('analyzes a 大限 by index with palace, index and bullets', () => {
    const a = analyzePeriod(chart, fortune, { kind: 'daxian', index: 0 })!;
    expect(a.kind).toBe('daxian');
    expect(a.palaceName).toBe(fortune.candles[0].palaceName);
    expect(a.title).toContain('大运');
    expect(a.bullets.length).toBeGreaterThan(0);
    expect(['旺', '平', '弱']).toContain(a.tone);
  });

  it('analyzes a 流年 by age with 干支 in the title', () => {
    const candle = fortune.candles[0];
    const fy = candle.flowYears[2];
    const a = analyzePeriod(chart, fortune, { kind: 'liunian', age: fy.age })!;
    expect(a.kind).toBe('liunian');
    expect(a.title).toContain(`${fy.year}`);
    expect(a.title).toContain(fy.ganZhi);
    expect(a.palaceName).toBe(fy.palaceName);
    expect(a.bullets.length).toBeGreaterThan(0);
  });

  it('returns null for an out-of-range selection', () => {
    expect(analyzePeriod(chart, fortune, { kind: 'daxian', index: 999 })).toBeNull();
    expect(analyzePeriod(chart, fortune, { kind: 'liunian', age: 9999 })).toBeNull();
  });
});
