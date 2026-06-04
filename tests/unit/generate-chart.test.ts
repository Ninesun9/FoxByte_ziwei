import { describe, expect, it } from 'vitest';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('generateChart', () => {
  it('returns a complete twelve-palace chart for a fixed birth profile', () => {
    const chart = generateChart({
      year: 1990,
      month: 5,
      day: 12,
      hour: 4,
      gender: 'male',
      name: '测试',
    });

    expect(chart.palaces).toHaveLength(12);
    expect(chart.daXians.length).toBeGreaterThan(0);
    expect(chart.wuxingJuName.length).toBeGreaterThan(0);
    expect(chart.palaces.some(p => p.isMingGong)).toBe(true);
    expect(chart.palaces.some(p => p.stars.some(s => s.name === '紫微'))).toBe(true);
  });
});
