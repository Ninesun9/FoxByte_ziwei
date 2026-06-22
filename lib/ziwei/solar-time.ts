/**
 * 真太阳时校正（纯函数，确定性，可单测）
 *
 * 标准钟表时（中国统一用 UTC+8 / 东经 120° 标准时）≠ 出生地真太阳时。
 * 真太阳时 = 标准时 + 经度时差 + 均时差：
 *   - 经度时差：每偏离 120° 一度差 4 分钟（偏西为负）；
 *   - 均时差（Equation of Time）：随日期变化的 ±~16 分钟修正。
 *
 * 本模块据出生地经度把用户所选「标准时时辰」校正为「真太阳时时辰」，供起盘使用。
 * 注意：表单只采到时辰（两小时一格）粒度，故以该时辰中心（标准时）为代表时刻做校正，
 * 边界附近可能损失精度——这是粒度所限，UI/文档已诚实标注。
 */

const CHINA_STANDARD_MERIDIAN = 120; // UTC+8 标准经线（东经 120°）

/** 一年中的第几天（1–366）。 */
function dayOfYear(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 0);
  const cur = Date.UTC(year, month - 1, day);
  return Math.round((cur - start) / 86_400_000);
}

/**
 * 均时差（分钟），经典近似式（约 ±0.5min 精度）。
 * 正值表示视太阳时快于平太阳时。
 */
export function equationOfTimeMinutes(year: number, month: number, day: number): number {
  const n = dayOfYear(year, month, day);
  const b = (2 * Math.PI * (n - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

/** 时辰中心（标准时分钟数）：子=00:00，每辰 120 分钟一格。 */
function shichenCenterMinutes(hour: number): number {
  return (((hour % 12) + 12) % 12) * 120;
}

/** 一日内分钟数 → 时辰地支序号（子时跨午夜：23:00–01:00 归 0）。 */
export function minutesToShichen(minutes: number): number {
  const m = ((minutes % 1440) + 1440) % 1440;
  return Math.floor(((m + 60) % 1440) / 120);
}

export interface SolarTimeCorrection {
  /** 用户所选时辰（地支序号 0–11） */
  originalHour: number;
  /** 校正后时辰（地支序号 0–11） */
  correctedHour: number;
  /** 跨午夜导致的日期偏移（-1 / 0 / +1 天） */
  dayOffset: number;
  /** 经度时差（分钟，偏西为负） */
  longitudeMinutes: number;
  /** 均时差（分钟） */
  eotMinutes: number;
  /** 总位移（分钟，四舍五入） */
  shiftMinutes: number;
  /** 校正是否实际改变了时辰 */
  changed: boolean;
}

/**
 * 把「标准时时辰 + 出生地经度」校正为真太阳时时辰。
 * 以所选时辰中心为代表时刻，叠加经度时差与均时差后重新归入时辰。
 */
export function correctTrueSolarHour(input: {
  year: number;
  month: number;
  day: number;
  hour: number;
  longitude: number;
}): SolarTimeCorrection {
  const { year, month, day, hour, longitude } = input;
  const originalHour = (((hour % 12) + 12) % 12);
  const longitudeMinutes = 4 * (longitude - CHINA_STANDARD_MERIDIAN);
  const eotMinutes = equationOfTimeMinutes(year, month, day);
  const shift = longitudeMinutes + eotMinutes;
  const correctedTotal = shichenCenterMinutes(originalHour) + shift;
  const correctedHour = minutesToShichen(correctedTotal);
  return {
    originalHour,
    correctedHour,
    dayOffset: Math.floor(correctedTotal / 1440),
    longitudeMinutes: Math.round(longitudeMinutes * 10) / 10,
    eotMinutes: Math.round(eotMinutes * 10) / 10,
    shiftMinutes: Math.round(shift),
    changed: correctedHour !== originalHour,
  };
}
