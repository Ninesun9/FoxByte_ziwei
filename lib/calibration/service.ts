/**
 * 校准路由共用的小工具：从 ChartRecord 还原出生资料、JSON 归一化。
 */

import type { Prisma } from '@prisma/client';
import type { BirthInfo } from '@/lib/ziwei/types';

export interface RecordBirthFields {
  name: string | null;
  gender: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  unknownTime: boolean;
  province: string | null;
  city: string | null;
  longitude: number | null;
}

/** 完整出生资料（含时辰），用于 emphasis / adopt */
export function birthInfoFromRecord(record: RecordBirthFields, hour = record.hour): BirthInfo {
  return {
    year: record.year,
    month: record.month,
    day: record.day,
    hour,
    gender: record.gender === 'male' ? 'male' : 'female',
    unknownTime: false,
    name: record.name ?? undefined,
    province: record.province ?? undefined,
    city: record.city ?? undefined,
    longitude: record.longitude ?? undefined,
  };
}

/** 无时辰出生资料，用于时辰反推枚举 */
export function rectifyBirthFromRecord(record: RecordBirthFields): Omit<BirthInfo, 'hour' | 'unknownTime'> {
  const { hour: _hour, unknownTime: _unknown, ...rest } = birthInfoFromRecord(record);
  void _hour;
  void _unknown;
  return rest;
}

export function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
