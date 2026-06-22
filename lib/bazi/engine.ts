/**
 * 八字（子平）引擎 — 基于 lunar-javascript
 *
 * 仅用于校准环节的时间锚点与交叉校验，不替代紫微解读。
 *
 * 重要：四柱中的年/月/日柱与大运均与「时辰」无关（大运顺逆只取决于年干阴阳 + 性别，
 * 起运取决于节气与生日）。只有时柱依赖时辰。故时辰反推不应依赖八字大运（见 spec §5.1）。
 */

import { Solar } from 'lunar-javascript';
import type { BirthInfo } from '@/lib/ziwei/types';

export interface Pillar {
  gan: string;
  zhi: string;
  ganZhi: string;
}

export interface BaziDaYun {
  startAge: number;   // 起始虚岁
  startYear: number;  // 公历起始年
  ganZhi: string;     // 大运干支
}

export interface BaziChart {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
  /** 出生后几年起运 */
  qiYunYearsAfterBirth: number;
  /** 真正的大运序列（已剔除起运前的「本运」空干支项）*/
  daYun: BaziDaYun[];
}

function toPillar(ganZhi: string): Pillar {
  return { gan: ganZhi.charAt(0), zhi: ganZhi.charAt(1), ganZhi };
}

/**
 * 由时辰地支索引（0=子…11=亥）取一个代表性钟表小时，喂给 lunar 求时柱。
 * 同一时辰内任意小时得到相同时柱；子时统一用早子（0 点，同日），与紫微默认排盘一致。
 */
function branchToClockHour(branch: number): number {
  return branch === 0 ? 0 : branch * 2 - 1;
}

export function buildBaziChart(birth: BirthInfo): BaziChart {
  const clockHour = branchToClockHour(birth.hour);
  const ec = Solar.fromYmdHms(birth.year, birth.month, birth.day, clockHour, 0, 0)
    .getLunar()
    .getEightChar();

  const genderInt = birth.gender === 'male' ? 1 : 0; // 1=男(顺排) 0=女(逆排)，已验证
  const yun = ec.getYun(genderInt);

  const daYun: BaziDaYun[] = yun
    .getDaYun()
    .filter(d => d.getGanZhi()) // 剔除起运前的本运（空干支）
    .map(d => ({ startAge: d.getStartAge(), startYear: d.getStartYear(), ganZhi: d.getGanZhi() }));

  return {
    year: toPillar(ec.getYear()),
    month: toPillar(ec.getMonth()),
    day: { gan: ec.getDayGan(), zhi: ec.getDayZhi(), ganZhi: ec.getDay() },
    hour: toPillar(ec.getTime()),
    qiYunYearsAfterBirth: yun.getStartYear(),
    daYun,
  };
}
