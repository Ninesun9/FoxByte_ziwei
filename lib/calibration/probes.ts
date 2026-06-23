/**
 * 校准探针生成
 *
 * 探针 = 由盘面唯一确定、绑定到具体年份、可二元判定的预测。
 * - source:'ziwei' 探针对「时辰」敏感（盘面随时辰旋转）→ 用于时辰反推判别。
 * - source:'bazi'  探针与时辰无关（年/月/日柱、大运不随时辰变）→ 仅作时间轴校验。
 *
 * 设计铁律：question（提问）与 rationale（盘面依据）分离，实现「先答后揭」。
 * 规则集全部可证伪。v2 在 v1（大限/桃花/主题宫/煞星/大运/冲日支）基础上加入
 * 四化（流年命宫逢化禄/权/科/忌）与天马驿动——四化随时辰旋转，是更强的时辰判别信号。
 */

import type { ZiweiChart } from '@/lib/ziwei/types';
import type { BaziChart } from '@/lib/bazi/engine';

export type ProbeTheme =
  | 'relationship'
  | 'career'
  | 'move'
  | 'health'
  | 'wealth'
  | 'family'
  | 'turning';

/**
 * 探针作答形式：
 * - binary    : 是/部分/否/记不清（主题校准 emphasis 沿用，判别力弱）
 * - area      : 强迫选择「主导领域」（同一年不同时辰把流年命宫落到不同宫位 → 最强时辰判别）
 * - direction : 方向判别 上行/下行/平稳（同一年不同时辰逢吉化或化忌）
 */
export type ProbeKind = 'binary' | 'area' | 'direction';

export interface ProbeOption {
  value: string;
  label: string;
}

/** 强迫选择固定选项（始终全列，不随盘面增删 → 不泄露时辰预测） */
export const AREA_OPTIONS: ProbeOption[] = [
  { value: 'relationship', label: '感情/婚姻' },
  { value: 'career', label: '事业/学业' },
  { value: 'move', label: '搬迁/远行/换环境' },
  { value: 'health', label: '健康/伤病' },
  { value: 'wealth', label: '钱财得失' },
  { value: 'family', label: '家庭/置业' },
  { value: 'none', label: '都没有特别突出' },
];

export const DIRECTION_OPTIONS: ProbeOption[] = [
  { value: 'up', label: '上行（顺利/得到/机会）' },
  { value: 'down', label: '下行（受挫/失去/伤病）' },
  { value: 'flat', label: '平稳/普通' },
];

export interface Probe {
  id: string;
  year: number; // 锚定公历年
  age: number; // 对应虚岁
  theme: ProbeTheme;
  polarity: 'positive' | 'negative' | 'neutral';
  source: 'ziwei' | 'bazi';
  kind: ProbeKind;
  options?: ProbeOption[]; // 强迫选择/方向题的选项；binary 题为空
  rationale: string; // 盘面依据（作答后才揭示）
  question: string; // 中性措辞、不泄露盘面术语
}

const SHA_STARS = ['擎羊', '陀罗', '火星', '铃星'];
const PEACH_STARS = ['红鸾', '天喜'];
const SIHUA_POS = ['禄', '权', '科']; // 吉化

export const PALACE_THEME: Record<string, ProbeTheme> = {
  夫妻: 'relationship',
  官禄: 'career',
  财帛: 'wealth',
  疾厄: 'health',
  迁移: 'move',
  田宅: 'family',
};

export const THEME_LABEL: Record<ProbeTheme, string> = {
  relationship: '感情/婚姻',
  career: '事业/工作',
  move: '搬迁/远行/环境变动',
  health: '健康/伤病',
  wealth: '财务',
  family: '家庭/置业',
  turning: '人生阶段转折',
};

export function yearToBranch(year: number): number {
  return ((year - 4) % 12 + 12) % 12;
}

export function ageToYear(birthYear: number, age: number): number {
  return birthYear + age - 1; // 虚岁：1 岁 = 出生年
}

function turningQuestion(year: number, age: number): string {
  return `${year} 年（约 ${age} 虚岁）前后，你是否经历过一次明显的人生转折——例如升学/参军/换城市/转行/婚姻或家庭结构的重大变化？`;
}

function themedQuestion(year: number, age: number, theme: ProbeTheme): string {
  return `${year} 年（约 ${age} 虚岁）前后，你在「${THEME_LABEL[theme]}」方面是否发生过较重要的事件？`;
}

/** 由 (year, theme) 生成中性提问（不泄露盘面术语），供反推问题集复用 */
export function questionFor(year: number, age: number, theme: ProbeTheme): string {
  return theme === 'turning' ? turningQuestion(year, age) : themedQuestion(year, age, theme);
}

/** 强迫选择「主导领域」提问（不泄露盘面术语） */
export function areaQuestion(year: number, age: number): string {
  return `${year} 年（约 ${age} 虚岁）前后，对你影响最深的一件事更接近下面哪一类？（若那段时间平淡无事，选最后一项）`;
}

/** 方向判别提问（不泄露盘面术语） */
export function directionQuestion(year: number, age: number): string {
  return `${year} 年（约 ${age} 虚岁）那段时间，你的整体处境更偏哪一种？`;
}

/** 生成探针；输入为同一组出生资料下的紫微盘与八字盘 */
export function buildProbes(ziwei: ZiweiChart, bazi: BaziChart): Probe[] {
  const birthYear = ziwei.birthInfo.year;
  const currentYear = birthYear + ziwei.currentAge;
  const probes: Probe[] = [];
  const seen = new Set<string>();

  // buildProbes（主题校准 emphasis）一律 binary；强迫选择/方向题在 rectify.ts 单独生成
  const add = (p: Omit<Probe, 'kind' | 'options'>) => {
    if (seen.has(p.id) || p.year < birthYear || p.year > currentYear) return;
    seen.add(p.id);
    probes.push({ ...p, kind: 'binary' });
  };

  // ── 紫微来源（时辰敏感）──────────────────────────────────
  // Z1: 大限换限年 → turning
  for (const dx of ziwei.daXians) {
    if (dx.startAge < 6) continue;
    const year = ageToYear(birthYear, dx.startAge);
    add({
      id: `ziwei-turning-${year}`,
      year,
      age: dx.startAge,
      theme: 'turning',
      polarity: 'neutral',
      source: 'ziwei',
      rationale: `紫微大限于 ${dx.startAge} 虚岁起换至${dx.palaceName}（大限转折）。`,
      question: turningQuestion(year, dx.startAge),
    });
  }

  // Z2: 流年命宫行经桃花宫（红鸾/天喜所在）→ relationship（限 16-45 岁，最多 2 条）
  const peachPalaces = ziwei.palaces.filter(p => p.stars.some(s => PEACH_STARS.includes(s.name)));
  let peachCount = 0;
  for (let age = 16; age <= 45 && peachCount < 2; age++) {
    const year = ageToYear(birthYear, age);
    const branch = yearToBranch(year);
    const hit = peachPalaces.find(p => p.branch === branch);
    if (!hit) continue;
    peachCount++;
    add({
      id: `ziwei-relationship-${year}`,
      year,
      age,
      theme: 'relationship',
      polarity: 'positive',
      source: 'ziwei',
      rationale: `流年命宫行经${hit.name}（含桃花星 ${hit.stars.filter(s => PEACH_STARS.includes(s.name)).map(s => s.name).join('、')}）。`,
      question: themedQuestion(year, age, 'relationship'),
    });
  }

  // Z3: 流年命宫入主题宫（夫妻/官禄/财帛/疾厄/迁移/田宅）且该宫有主星 → 对应主题
  //     盛年窗 25-50 岁，每个主题取最早一次，避免问题过多
  const themedDone = new Set<ProbeTheme>();
  for (let age = 25; age <= 50; age++) {
    const year = ageToYear(birthYear, age);
    const branch = yearToBranch(year);
    const palace = ziwei.palaces.find(p => p.branch === branch);
    if (!palace) continue;
    const theme = PALACE_THEME[palace.name];
    if (!theme || themedDone.has(theme)) continue;
    if (!palace.stars.some(s => s.type === 'major')) continue;
    themedDone.add(theme);
    add({
      id: `ziwei-${theme}-${year}`,
      year,
      age,
      theme,
      polarity: theme === 'health' ? 'negative' : 'neutral',
      source: 'ziwei',
      rationale: `流年命宫入${palace.name}（${palace.stars.filter(s => s.type === 'major').map(s => s.name).join('、')}）。`,
      question: themedQuestion(year, age, theme),
    });
  }

  // Z4: 煞星密集的大限（≥2 煞）→ 该大限中点年的低谷探针
  for (const dx of ziwei.daXians) {
    const palace = ziwei.palaces.find(p => p.branch === dx.palaceBranch);
    if (!palace) continue;
    const shaCount = palace.stars.filter(s => SHA_STARS.includes(s.name)).length;
    if (shaCount < 2) continue;
    const midAge = Math.round((dx.startAge + dx.endAge) / 2);
    const year = ageToYear(birthYear, midAge);
    add({
      id: `ziwei-negative-${year}`,
      year,
      age: midAge,
      theme: 'health',
      polarity: 'negative',
      source: 'ziwei',
      rationale: `${dx.palaceName}大限会${shaCount}颗煞星（${palace.stars.filter(s => SHA_STARS.includes(s.name)).map(s => s.name).join('、')}），主该十年较多波折。`,
      question: `${year} 年（约 ${midAge} 虚岁）前后那段时间，你是否经历过较明显的低谷、压力或健康/意外问题？`,
    });
  }

  // Z5/Z6: 流年命宫逢四化（吉化禄/权/科 → 正；化忌 → 负）。四化星随时辰旋转所在宫，
  //        是强时辰判别信号。盛年窗 18-55，吉化与忌各最多 2 条；同年只取其一避免双问。
  let sihuaPos = 0;
  let sihuaNeg = 0;
  for (let age = 18; age <= 55 && (sihuaPos < 2 || sihuaNeg < 2); age++) {
    const year = ageToYear(birthYear, age);
    const branch = yearToBranch(year);
    const palace = ziwei.palaces.find(p => p.branch === branch);
    if (!palace) continue;
    const theme = PALACE_THEME[palace.name] ?? 'turning';

    const posStar = palace.stars.find(s => s.siHua && SIHUA_POS.includes(s.siHua));
    if (posStar && sihuaPos < 2) {
      sihuaPos++;
      add({
        id: `ziwei-sihua-pos-${year}`,
        year,
        age,
        theme,
        polarity: 'positive',
        source: 'ziwei',
        rationale: `流年命宫入${palace.name}，逢${posStar.name}化${posStar.siHua}（吉化），主该方面有进展或机遇。`,
        question: questionFor(year, age, theme),
      });
      continue; // 同年不再出忌探针
    }

    const negStar = palace.stars.find(s => s.siHua === '忌');
    if (negStar && sihuaNeg < 2) {
      sihuaNeg++;
      add({
        id: `ziwei-sihua-neg-${year}`,
        year,
        age,
        theme,
        polarity: 'negative',
        source: 'ziwei',
        rationale: `流年命宫入${palace.name}，逢${negStar.name}化忌，主该方面易有阻滞或操心事。`,
        question: questionFor(year, age, theme),
      });
    }
  }

  // Z7: 流年命宫坐天马 → 驿动/远行/环境变动（move）。最多 1 条，补足 move 主题覆盖。
  for (let age = 16; age <= 55; age++) {
    const year = ageToYear(birthYear, age);
    const branch = yearToBranch(year);
    const palace = ziwei.palaces.find(p => p.branch === branch);
    if (!palace || !palace.stars.some(s => s.name === '天马')) continue;
    add({
      id: `ziwei-tianma-${year}`,
      year,
      age,
      theme: 'move',
      polarity: 'positive',
      source: 'ziwei',
      rationale: `流年命宫行经${palace.name}（坐天马，主驿动/远行/环境变动）。`,
      question: themedQuestion(year, age, 'move'),
    });
    break;
  }

  // ── 八字来源（时辰无关，仅作时间轴校验）────────────────────
  // B1: 大运换运年 → turning（bazi）
  for (const d of bazi.daYun) {
    if (d.startAge < 6) continue;
    add({
      id: `bazi-turning-${d.startYear}`,
      year: d.startYear,
      age: d.startAge,
      theme: 'turning',
      polarity: 'neutral',
      source: 'bazi',
      rationale: `八字大运于 ${d.startAge} 虚岁起换至 ${d.ganZhi}。`,
      question: turningQuestion(d.startYear, d.startAge),
    });
  }

  // B2: 流年地支冲日支（六冲）→ negative（限 18-55 岁，最多 2 条）
  const dayZhiIndex = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(bazi.day.zhi);
  if (dayZhiIndex >= 0) {
    let clashCount = 0;
    for (let age = 18; age <= 55 && clashCount < 2; age++) {
      const year = ageToYear(birthYear, age);
      if ((yearToBranch(year) + 6) % 12 !== dayZhiIndex) continue;
      clashCount++;
      add({
        id: `bazi-negative-${year}`,
        year,
        age,
        theme: 'health',
        polarity: 'negative',
        source: 'bazi',
        rationale: `八字流年地支冲日支（${bazi.day.zhi}），主该年动荡或身体/情绪起伏。`,
        question: `${year} 年（约 ${age} 虚岁）前后，你是否经历过较明显的动荡、冲突或身体不适？`,
      });
    }
  }

  return probes.sort((a, b) => a.year - b.year);
}
