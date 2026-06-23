import { describe, expect, it } from 'vitest';
import { buildKeyNodes } from '@/lib/charts/keynodes';
import { generateChart } from '@/lib/ziwei/algorithm';

const birth = { year: 1990, month: 5, day: 12, hour: 4, gender: 'male' as const };
const chart = generateChart(birth);
const currentYear = birth.year + chart.currentAge;

describe('buildKeyNodes', () => {
  it('emits only future, year-sorted, bounded nodes', () => {
    const nodes = buildKeyNodes(chart, { years: 15, max: 12 });
    expect(nodes.length).toBeLessThanOrEqual(12);
    for (let i = 0; i < nodes.length; i++) {
      expect(nodes[i].year).toBeGreaterThan(currentYear);
      expect(nodes[i].year).toBeLessThanOrEqual(currentYear + 15);
      if (i > 0) expect(nodes[i].year).toBeGreaterThanOrEqual(nodes[i - 1].year);
      expect(nodes[i].rationale.length).toBeGreaterThan(0);
    }
  });

  it('returns nothing when the birth hour is unknown', () => {
    const unknown = generateChart({ ...birth, unknownTime: true });
    expect(buildKeyNodes(unknown)).toEqual([]);
  });

  it('is deterministic', () => {
    expect(buildKeyNodes(chart)).toEqual(buildKeyNodes(chart));
  });
});
