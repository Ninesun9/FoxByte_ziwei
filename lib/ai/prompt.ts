/**
 * 紫微斗数 AI 解读 prompt 构造
 *
 * 设计：把排盘结果结构化喂给模型，约束其只依据盘面事实解读，避免编造星曜/宫位。
 */

import type { ZiweiChart } from '@/lib/ziwei/types';
import type { ChartSummary } from '@/lib/charts/summary';
import { THEME_LABEL, type ProbeTheme } from '@/lib/calibration/probes';

const BRANCH_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

const SYSTEM_PROMPT = [
  '你是一位严谨的紫微斗数命理师，遵循倪海厦《天纪》体系：',
  '四化以本命年干为准、固定不动；不使用飞星派的宫干自化、大限四化、来因宫等工具。',
  '解读规则：',
  '1. 只依据下方提供的盘面事实，不得编造盘中不存在的星曜、宫位或格局。',
  '2. 语气专业、克制、可执行，避免宿命论与恐吓式表述。',
  '3. 若时辰不详，须明确提示时柱相关（尤其命宫/身宫）结论不可靠。',
  '4. 用简体中文，结构清晰（可用小标题与要点）。',
].join('\n');

function describePalaceMajorStars(chart: ZiweiChart): string {
  return chart.palaces
    .map(p => {
      const majors = p.stars.filter(s => s.type === 'major');
      const starText = majors.length
        ? majors
            .map(s => `${s.name}${s.brightness === 'bright' ? '(庙旺)' : s.brightness === 'dim' ? '(落陷)' : ''}${s.siHua ? `化${s.siHua}` : ''}`)
            .join('、')
        : p.isEmpty && p.borrowedFromName
          ? `空宫，借${p.borrowedFromName}（${p.borrowedStars?.join('、') ?? ''}）`
          : '空宫';
      return `- ${p.name}（${BRANCH_NAMES[p.branch]}）：${starText}`;
    })
    .join('\n');
}

function describePatterns(chart: ZiweiChart): string {
  if (!chart.patterns.length) return '（未识别出显著格局）';
  return chart.patterns
    .map(p => `- ${p.name}【${p.level}】：${p.description}${p.source ? `（${p.source}）` : ''}`)
    .join('\n');
}

/**
 * 已确认侧重主题 → 受护栏约束的 prompt 段落。
 * 仅在用户经 emphasis 校准、用可证伪的过往真实事件确认主题后注入。
 */
function describeEmphasis(themes: string[]): string {
  const labels = [
    ...new Set(themes.map(t => THEME_LABEL[t as ProbeTheme]).filter((l): l is string => Boolean(l))),
  ];
  if (!labels.length) return '';
  return [
    '## 已确认侧重主题（来自用户校准）',
    `用户已用过往真实事件确认以下方面确有显著经历：${labels.join('、')}。`,
    '解读时可适当加重这些方面的篇幅与具体度，但严禁据此编造盘中不存在的星曜或用户未提供的事实。',
  ].join('\n');
}

export function buildInterpretationPrompt(
  chart: ZiweiChart,
  summary: ChartSummary,
  topic?: string,
  confirmedThemes?: string[],
): { system: string; user: string } {
  const { birthInfo } = chart;
  const genderText = birthInfo.gender === 'male' ? '男' : '女';
  const currentDaXian = summary.currentDaXian ?? '（暂无）';
  const timeCaveat = chart.unknownTime
    ? '【注意】时辰不详，已按子时排盘，命宫/身宫及时柱相关结论不可靠，请在解读中说明。'
    : '';
  // 真太阳时校正后，实际排盘时辰为 correctedHour（非用户原选）；prompt 须据此报告，避免误导。
  const corr = chart.solarTimeCorrection;
  const effectiveHour = corr ? corr.correctedHour : birthInfo.hour;
  const solarNote =
    corr && corr.changed
      ? `（已按出生地经度做真太阳时校正：原选${BRANCH_NAMES[corr.originalHour]}时 → 实际排盘${BRANCH_NAMES[corr.correctedHour]}时）`
      : '';
  const emphasis = confirmedThemes?.length ? describeEmphasis(confirmedThemes) : '';

  const user = [
    '请基于以下命盘进行解读。',
    '',
    '## 基本信息',
    `性别：${genderText}`,
    `公历生日：${birthInfo.year}-${birthInfo.month}-${birthInfo.day}`,
    ...(chart.unknownTime ? [] : [`出生时辰：${BRANCH_NAMES[effectiveHour]}时${solarNote}`]),
    `五行局：${chart.wuxingJuName}`,
    `命宫：${summary.mingGongName}（主星：${summary.mingGongStars.join('、') || '空宫'}）`,
    `身宫：${summary.shenGongName}`,
    `当前大限：${currentDaXian}`,
    `当前虚岁：${chart.currentAge}`,
    ...(timeCaveat ? [timeCaveat] : []),
    '',
    '## 十二宫主星',
    describePalaceMajorStars(chart),
    '',
    '## 识别格局',
    describePatterns(chart),
    '',
    ...(emphasis ? [emphasis, ''] : []),
    topic
      ? `## 用户重点关注\n${topic}\n\n请围绕该问题给出针对性解读，同时简要交代整体格局背景。`
      : '## 解读要求\n请给出整体性命盘解读：性格特质、事业财运倾向、当前大限要点、需注意事项。',
  ].join('\n');

  return { system: SYSTEM_PROMPT, user };
}
