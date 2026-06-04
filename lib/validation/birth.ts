import { z } from 'zod';
import type { BirthInfo } from '@/lib/ziwei/types';

const birthSchema = z.object({
  clientId: z.string().min(8).max(128),
  name: z.string().trim().max(80).optional(),
  year: z.coerce.number().int().min(1900).max(2026),
  month: z.coerce.number().int().min(1).max(12),
  day: z.coerce.number().int().min(1).max(31),
  hour: z.coerce.number().int().min(0).max(11).optional(),
  unknownTime: z.coerce.boolean().default(false),
  gender: z.enum(['male', 'female']),
  province: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  longitude: z.coerce.number().min(70).max(140).optional(),
});

export type ParsedBirthInput = BirthInfo & {
  clientId: string;
  unknownTime: boolean;
};

function isValidDate(year: number, month: number, day: number) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseBirthInput(input: unknown): ParsedBirthInput {
  const parsed = birthSchema.parse(input);
  if (!isValidDate(parsed.year, parsed.month, parsed.day)) {
    throw new Error('Invalid birth date');
  }
  if (!parsed.unknownTime && parsed.hour === undefined) {
    throw new Error('Birth hour is required when unknownTime is false');
  }

  return {
    clientId: parsed.clientId,
    name: parsed.name || undefined,
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
    hour: parsed.unknownTime ? 0 : parsed.hour ?? 0,
    unknownTime: parsed.unknownTime,
    gender: parsed.gender,
    province: parsed.province || undefined,
    city: parsed.city || undefined,
    longitude: parsed.longitude,
  };
}
