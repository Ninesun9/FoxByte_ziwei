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
import { STEMS, BRANCHES } from '@/lib/ziwei/constants';

export type ShiShen =
  | '比肩' | '劫财' | '食神' | '伤官' | '偏财'
  | '正财' | '七杀' | '正官' | '偏印' | '正印' | '日主';

export interface Pillar {
  gan: string;
  zhi: string;
  ganZhi: string;
  /** 天干十神（相对日主）；日柱天干为「日主」 */
  ganShiShen?: ShiShen;
}

export interface BaziDaYun {
  startAge: number;   // 起始虚岁
  startYear: number;  // 公历起始年
  ganZhi: string;     // 大运干支
  ganShiShen?: ShiShen; // 大运天干十神（引动何种十神）
}

/** 神煞（取日支三合局，给出对应地支名） */
export interface ShenSha {
  yima: string;     // 驿马（驿动/远行/出国）
  taohua: string;   // 桃花/咸池（感情/人缘）
  huagai: string;   // 华盖（孤高/玄学/才艺）
  jiangxing: string;// 将星（领导/权位）
}

export interface BaziChart {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
  /** 日主天干 */
  dayMaster: string;
  /** 日主五行（木火土金水）*/
  dayMasterElement: string;
  /** 神煞地支（取日支三合）*/
  shenSha: ShenSha;
  /** 出生后几年起运 */
  qiYunYearsAfterBirth: number;
  /** 真正的大运序列（已剔除起运前的「本运」空干支项）*/
  daYun: BaziDaYun[];
}

const ELEMENTS = ['木', '火', '土', '金', '水'];

/** 天干五行序号：甲乙=木0 丙丁=火1 戊己=土2 庚辛=金3 壬癸=水4 */
function ganElement(ganIndex: number): number {
  return Math.floor(ganIndex / 2);
}

/**
 * 十神：以日主天干为「我」，求另一天干相对日主的十神。
 * 生序 木→火→土→金→水→木；克序 木克土、土克水、水克火、火克金、金克木。
 */
function shiShenOf(dayGanIndex: number, otherGanIndex: number): ShiShen {
  const de = ganElement(dayGanIndex);
  const oe = ganElement(otherGanIndex);
  const sameYinYang = dayGanIndex % 2 === otherGanIndex % 2;
  if (de === oe) return sameYinYang ? '比肩' : '劫财';
  if ((de + 1) % 5 === oe) return sameYinYang ? '食神' : '伤官'; // 我生
  if ((oe + 1) % 5 === de) return sameYinYang ? '偏印' : '正印'; // 生我
  if ((de + 2) % 5 === oe) return sameYinYang ? '偏财' : '正财'; // 我克
  return sameYinYang ? '七杀' : '正官'; // 克我
}

/** 由日支求神煞地支（三合局四类：申子辰 / 寅午戌 / 巳酉丑 / 亥卯未）*/
function shenShaOf(dayZhiIndex: number): ShenSha {
  const g = ((dayZhiIndex % 4) + 4) % 4; // 0:申子辰 1:巳酉丑 2:寅午戌 3:亥卯未
  const yima = [2, 11, 8, 5][g];      // 寅/亥/申/巳
  const taohua = [9, 6, 3, 0][g];     // 酉/午/卯/子
  const huagai = [4, 1, 10, 7][g];    // 辰/丑/戌/未
  const jiangxing = [0, 9, 6, 3][g];  // 子/酉/午/卯
  return {
    yima: BRANCHES[yima],
    taohua: BRANCHES[taohua],
    huagai: BRANCHES[huagai],
    jiangxing: BRANCHES[jiangxing],
  };
}

function toPillar(ganZhi: string, dayGanIndex?: number): Pillar {
  const gan = ganZhi.charAt(0);
  const zhi = ganZhi.charAt(1);
  const ganShiShen =
    dayGanIndex === undefined
      ? undefined
      : STEMS.indexOf(gan) === dayGanIndex && dayGanIndex >= 0
        ? '日主'
        : shiShenOf(dayGanIndex, STEMS.indexOf(gan));
  return { gan, zhi, ganZhi, ganShiShen };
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

  const dayGan = ec.getDayGan();
  const dayZhi = ec.getDayZhi();
  const dayGanIndex = STEMS.indexOf(dayGan);
  const dayZhiIndex = BRANCHES.indexOf(dayZhi);

  const daYun: BaziDaYun[] = yun
    .getDaYun()
    .filter(d => d.getGanZhi()) // 剔除起运前的本运（空干支）
    .map(d => {
      const gz = d.getGanZhi();
      const gan = gz.charAt(0);
      const ganShiShen = dayGanIndex >= 0 ? shiShenOf(dayGanIndex, STEMS.indexOf(gan)) : undefined;
      return { startAge: d.getStartAge(), startYear: d.getStartYear(), ganZhi: gz, ganShiShen };
    });

  return {
    year: toPillar(ec.getYear(), dayGanIndex),
    month: toPillar(ec.getMonth(), dayGanIndex),
    day: { gan: dayGan, zhi: dayZhi, ganZhi: ec.getDay(), ganShiShen: '日主' },
    hour: toPillar(ec.getTime(), dayGanIndex),
    dayMaster: dayGan,
    dayMasterElement: dayGanIndex >= 0 ? ELEMENTS[ganElement(dayGanIndex)] : '',
    shenSha: dayZhiIndex >= 0 ? shenShaOf(dayZhiIndex) : { yima: '', taohua: '', huagai: '', jiangxing: '' },
    qiYunYearsAfterBirth: yun.getStartYear(),
    daYun,
  };
}
