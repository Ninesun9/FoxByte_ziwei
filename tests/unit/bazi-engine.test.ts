import { describe, expect, it } from 'vitest';
import { buildBaziChart } from '@/lib/bazi/engine';

const base = { year: 1990, month: 5, day: 12, hour: 4 } as const;

describe('buildBaziChart', () => {
  it('computes the time-independent pillars (year/month/day)', () => {
    const chart = buildBaziChart({ ...base, gender: 'male' });
    expect(chart.year.ganZhi).toBe('庚午');
    expect(chart.month.ganZhi).toBe('辛巳');
    expect(chart.day.ganZhi).toBe('丁丑');
    expect(chart.day.zhi).toBe('丑');
  });

  it('orders luck cycles forward for yang-year male (顺排)', () => {
    const chart = buildBaziChart({ ...base, gender: 'male' });
    // 月柱 辛巳 → 顺排首步 壬午
    expect(chart.daYun[0].ganZhi).toBe('壬午');
    expect(chart.daYun[0].startAge).toBe(9);
    expect(chart.qiYunYearsAfterBirth).toBe(8);
  });

  it('orders luck cycles backward for yang-year female (逆排)', () => {
    const chart = buildBaziChart({ ...base, gender: 'female' });
    // 月柱 辛巳 → 逆排首步 庚辰
    expect(chart.daYun[0].ganZhi).toBe('庚辰');
    expect(chart.qiYunYearsAfterBirth).toBe(2);
  });

  it('excludes the empty pre-start 本运 entry', () => {
    const chart = buildBaziChart({ ...base, gender: 'male' });
    expect(chart.daYun.every(d => d.ganZhi.length === 2)).toBe(true);
  });
});
