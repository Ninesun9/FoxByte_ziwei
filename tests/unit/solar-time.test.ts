import { describe, expect, it } from 'vitest';
import { correctTrueSolarHour, equationOfTimeMinutes, minutesToShichen } from '@/lib/ziwei/solar-time';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('equationOfTimeMinutes', () => {
  it('is negative in mid-February (sun slow) and positive in early November', () => {
    expect(equationOfTimeMinutes(2000, 2, 11)).toBeLessThan(-8);
    expect(equationOfTimeMinutes(2000, 11, 3)).toBeGreaterThan(10);
  });

  it('stays within the physical ±~16 minute envelope', () => {
    for (let m = 1; m <= 12; m++) {
      const eot = equationOfTimeMinutes(2001, m, 15);
      expect(Math.abs(eot)).toBeLessThan(18);
    }
  });
});

describe('minutesToShichen', () => {
  it('maps the 子时 window (23:00–01:00) to branch 0', () => {
    expect(minutesToShichen(23 * 60)).toBe(0); // 23:00
    expect(minutesToShichen(0)).toBe(0); // 00:00
    expect(minutesToShichen(60 - 1)).toBe(0); // 00:59
  });

  it('maps representative hours to their 时辰', () => {
    expect(minutesToShichen(60)).toBe(1); // 01:00 丑
    expect(minutesToShichen(7 * 60)).toBe(4); // 07:00 辰
    expect(minutesToShichen(12 * 60)).toBe(6); // 12:00 午
  });

  it('normalizes negative and overflow minutes', () => {
    expect(minutesToShichen(-120)).toBe(11); // 22:00 prev day -> 亥
    expect(minutesToShichen(1440 + 60)).toBe(1); // wraps to 01:00 -> 丑
  });
});

describe('correctTrueSolarHour', () => {
  it('barely shifts at the standard meridian (120°): only the equation of time applies', () => {
    const c = correctTrueSolarHour({ year: 2000, month: 6, day: 21, hour: 6, longitude: 120 });
    expect(c.longitudeMinutes).toBe(0);
    expect(Math.abs(c.eotMinutes)).toBeLessThan(18);
    // 午时中心 12:00 ± <18min 不跨辰
    expect(c.correctedHour).toBe(6);
    expect(c.changed).toBe(false);
  });

  it('pulls western longitudes earlier (90° ≈ −2h): 午 → 巳', () => {
    const c = correctTrueSolarHour({ year: 2000, month: 6, day: 21, hour: 6, longitude: 90 });
    expect(c.longitudeMinutes).toBe(-120);
    expect(c.correctedHour).toBe(5);
    expect(c.changed).toBe(true);
    expect(c.dayOffset).toBe(0);
  });

  it('rolls to the previous day when correction crosses midnight (子 west → 亥 −1d)', () => {
    const c = correctTrueSolarHour({ year: 2000, month: 6, day: 21, hour: 0, longitude: 90 });
    expect(c.correctedHour).toBe(11); // 亥
    expect(c.dayOffset).toBe(-1);
  });
});

describe('generateChart integration', () => {
  it('marks timeSource=truesolar and attaches correction when longitude is given', () => {
    const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 6, gender: 'male', longitude: 90 });
    expect(chart.timeSource).toBe('truesolar');
    expect(chart.solarTimeCorrection?.correctedHour).toBe(5);
  });

  it('leaves timeSource=shichen and no correction without longitude', () => {
    const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 6, gender: 'male' });
    expect(chart.timeSource).toBe('shichen');
    expect(chart.solarTimeCorrection).toBeUndefined();
  });

  it('does not correct unknown-time charts even if longitude is present', () => {
    const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 0, gender: 'male', unknownTime: true, longitude: 90 });
    expect(chart.timeSource).toBe('unknown');
    expect(chart.solarTimeCorrection).toBeUndefined();
  });
});
