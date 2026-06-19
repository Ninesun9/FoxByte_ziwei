/**
 * 紫微斗数 AI 解读 prompt 构造
 *
 * 设计：把排盘结果结构化喂给模型，约束其只依据盘面事实解读，避免编造星曜/宫位。
 */

import type { ZiweiChart } from '@/lib/ziwei/types';
import type { ChartSummary } from '@/lib/charts/summary';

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

export function buildInterpretationPrompt(
  chart: ZiweiChart,
  summary: ChartSummary,
  topic?: string,
): { system: string; user: string } {
  const { birthInfo } = chart;
  const genderText = birthInfo.gender === 'male' ? '男' : '女';
  const currentDaXian = summary.currentDaXian ?? '（暂无）';
  const timeCaveat = chart.unknownTime
    ? '【注意】时辰不详，已按子时排盘，命宫/身宫及时柱相关结论不可靠，请在解读中说明。'
    : '';

  const user = [
    '请基于以下命盘进行解读。',
    '',
    '## 基本信息',
    `性别：${genderText}`,
    `公历生日：${birthInfo.year}-${birthInfo.month}-${birthInfo.day}`,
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
    topic
      ? `## 用户重点关注\n${topic}\n\n请围绕该问题给出针对性解读，同时简要交代整体格局背景。`
      : '## 解读要求\n请给出整体性命盘解读：性格特质、事业财运倾向、当前大限要点、需注意事项。',
  ].join('\n');

  return { system: SYSTEM_PROMPT, user };
}
