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

  it('covers all twelve branches exactly once (board renders by branch)', () => {
    const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });
    const branches = chart.palaces.map(p => p.branch).sort((a, b) => a - b);
    expect(branches).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('populates patterns and time-source metadata', () => {
    const known = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });
    expect(known.timeSource).toBe('shichen');
    expect(known.unknownTime).toBe(false);
    expect(Array.isArray(known.patterns)).toBe(true);

    const unknown = generateChart({ year: 1990, month: 5, day: 12, hour: 0, gender: 'male', unknownTime: true });
    expect(unknown.timeSource).toBe('unknown');
    expect(unknown.unknownTime).toBe(true);
  });
});
