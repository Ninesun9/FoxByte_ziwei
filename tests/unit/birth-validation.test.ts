import { describe, expect, it } from 'vitest';
import { parseBirthInput } from '@/lib/validation/birth';

describe('parseBirthInput', () => {
  it('normalizes a valid known-time input', () => {
    const parsed = parseBirthInput({
      clientId: 'client-a',
      year: 1990,
      month: 5,
      day: 12,
      hour: 4,
      unknownTime: false,
      gender: 'male',
      name: '测试',
      city: '北京',
      longitude: 116.4,
    });

    expect(parsed.year).toBe(1990);
    expect(parsed.hour).toBe(4);
    expect(parsed.gender).toBe('male');
  });

  it('uses zi hour for unknown time', () => {
    const parsed = parseBirthInput({
      clientId: 'client-a',
      year: 1990,
      month: 5,
      day: 12,
      unknownTime: true,
      gender: 'female',
    });

    expect(parsed.hour).toBe(0);
    expect(parsed.unknownTime).toBe(true);
  });

  it('rejects invalid dates', () => {
    expect(() =>
      parseBirthInput({
        clientId: 'client-a',
        year: 2026,
        month: 2,
        day: 31,
        hour: 1,
        gender: 'male',
      }),
    ).toThrow('Invalid birth date');
  });
});
