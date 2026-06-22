import { describe, expect, it } from 'vitest';
import { buildProbes } from '@/lib/calibration/probes';
import { buildBaziChart } from '@/lib/bazi/engine';
import { generateChart } from '@/lib/ziwei/algorithm';

const birth = { year: 1990, month: 5, day: 12, hour: 4, gender: 'male' as const };
const ziwei = generateChart(birth);
const bazi = buildBaziChart(birth);
const probes = buildProbes(ziwei, bazi);
const currentYear = birth.year + ziwei.currentAge;

describe('buildProbes', () => {
  it('produces a bounded, non-empty probe set', () => {
    expect(probes.length).toBeGreaterThan(3);
    expect(probes.length).toBeLessThanOrEqual(30);
  });

  it('anchors every probe to a year within the lived span', () => {
    for (const p of probes) {
      expect(p.year).toBeGreaterThanOrEqual(birth.year);
      expect(p.year).toBeLessThanOrEqual(currentYear);
      expect(p.age).toBe(p.year - birth.year + 1);
    }
  });

  it('keeps question and rationale separate (answer-before-reveal)', () => {
    for (const p of probes) {
      expect(p.question.length).toBeGreaterThan(0);
      expect(p.rationale.length).toBeGreaterThan(0);
      // 提问中不得泄露盘面术语（大限/大运/桃花/煞/冲）
      expect(p.question).not.toMatch(/大限|大运|桃花|煞|冲日支/);
    }
  });

  it('draws from both engines', () => {
    expect(probes.some(p => p.source === 'ziwei')).toBe(true);
    expect(probes.some(p => p.source === 'bazi')).toBe(true);
  });

  it('includes turning-point probes from luck-cycle transitions', () => {
    expect(probes.some(p => p.theme === 'turning')).toBe(true);
  });

  it('is deterministic and free of duplicate ids', () => {
    const again = buildProbes(generateChart(birth), buildBaziChart(birth));
    expect(again).toEqual(probes);
    expect(new Set(probes.map(p => p.id)).size).toBe(probes.length);
  });

  // ── v2 规则 ──
  it('emits 四化 probes (流年命宫逢化禄/权/科/忌), capped at 2 positive + 2 negative', () => {
    const pos = probes.filter(p => p.id.startsWith('ziwei-sihua-pos'));
    const neg = probes.filter(p => p.id.startsWith('ziwei-sihua-neg'));
    expect(pos.length + neg.length).toBeGreaterThan(0); // 本盘确有四化探针
    expect(pos.length).toBeLessThanOrEqual(2);
    expect(neg.length).toBeLessThanOrEqual(2);
    // 吉化为正、忌为负
    expect(pos.every(p => p.polarity === 'positive')).toBe(true);
    expect(neg.every(p => p.polarity === 'negative')).toBe(true);
    // 依据揭示四化，提问不泄露
    for (const p of [...pos, ...neg]) {
      expect(p.rationale).toMatch(/化(禄|权|科|忌)/);
      expect(p.question).not.toMatch(/四化|化禄|化忌/);
    }
  });

  it('keeps the 天马 move probe to at most one and distinct from 主题宫 move', () => {
    const tianma = probes.filter(p => p.id.startsWith('ziwei-tianma'));
    expect(tianma.length).toBeLessThanOrEqual(1);
    expect(tianma.every(p => p.theme === 'move')).toBe(true);
  });

  it('ziwei-source probes are 时辰-sensitive (rotate with 时辰)', () => {
    const ids = (hour: number) => {
      const b = { year: 1990, month: 5, day: 12, hour, gender: 'male' as const };
      return new Set(buildProbes(generateChart(b), buildBaziChart(b)).filter(p => p.source === 'ziwei').map(p => p.id));
    };
    const a = ids(0);
    const b = ids(6);
    const identical = a.size === b.size && [...a].every(x => b.has(x));
    expect(identical).toBe(false);
  });
});
