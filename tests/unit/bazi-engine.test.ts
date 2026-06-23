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

  it('derives day master, 十神 and 神煞 (日主丁火, 日支丑→巳酉丑三合)', () => {
    const chart = buildBaziChart({ ...base, gender: 'male' });
    expect(chart.dayMaster).toBe('丁');
    expect(chart.dayMasterElement).toBe('火');
    // 庚=正财(火克金、异阴阳)、辛=偏财(同阴阳)、日柱=日主
    expect(chart.year.ganShiShen).toBe('正财');
    expect(chart.month.ganShiShen).toBe('偏财');
    expect(chart.day.ganShiShen).toBe('日主');
    // 巳酉丑：驿马亥 / 桃花午 / 华盖丑 / 将星酉
    expect(chart.shenSha).toEqual({ yima: '亥', taohua: '午', huagai: '丑', jiangxing: '酉' });
    // 大运首步 壬午：壬水克丁火、异阴阳 → 正官
    expect(chart.daYun[0].ganShiShen).toBe('正官');
  });
});
