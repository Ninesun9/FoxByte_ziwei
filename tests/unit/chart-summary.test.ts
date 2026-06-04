import { describe, expect, it } from 'vitest';
import { buildChartSummary } from '@/lib/charts/summary';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('buildChartSummary', () => {
  it('extracts stable summary fields from a chart', () => {
    const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });
    const summary = buildChartSummary(chart);

    expect(summary.mingGongName).toContain('命');
    expect(Array.isArray(summary.mingGongStars)).toBe(true);
    expect(summary.wuxingJuName.length).toBeGreaterThan(0);
  });
});
