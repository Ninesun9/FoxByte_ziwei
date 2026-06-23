/**
 * 「应期验证」校准 prompt（混合：规则定锚 + AI 推理成文）
 *
 * - 规则层把可证伪的盘面事实 + 「对时辰最敏感的年份」喂进来（定锚）；
 * - AI 按《三命通会》《滴天髓》应期验证法，分领域写出具体、带依据与置信的问题（成文）。
 *
 * 诚实护栏（沿用项目一贯立场）：
 * - 判别性问题（能区分时辰/时柱）必须可证伪、且**不泄露盘面术语**（先答后揭）。
 * - 侧写问题可带置信，但不得用高基准率冷读冒充命中；标注 discriminative=false。
 * - 只依据给定盘面事实推理，严禁编造星曜/十神/事件。
 */

import type { ZiweiChart } from '@/lib/ziwei/types';
import type { BaziChart } from '@/lib/bazi/engine';
import type { ChatMessage } from './stream';

const BRANCH_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export interface DiscriminativeAnchor {
  year: number;
  age: number;
  hint: string; // 该年时辰敏感的内部说明（不展示给用户）
}

export interface EventQuestion {
  id: string;
  domain: string;
  text: string;
  discriminative: boolean;
  confidence: number;
  reasoning: string;
}

export interface EventQuestionnaire {
  intro: string;
  groups: { domain: string; title: string; questions: EventQuestion[] }[];
}

function ziweiFacts(chart: ZiweiChart): string {
  const lines = chart.palaces.map(p => {
    const majors = p.stars.filter(s => s.type === 'major');
    const txt = majors.length
      ? majors.map(s => `${s.name}${s.brightness === 'bright' ? '庙旺' : s.brightness === 'dim' ? '落陷' : ''}${s.siHua ? `化${s.siHua}` : ''}`).join('、')
      : '空宫';
    return `${p.name}(${BRANCH_NAMES[p.branch]}):${txt}`;
  });
  return lines.join('；');
}

function baziFacts(bazi: BaziChart): string {
  const pillar = (label: string, p: BaziChart['year']) =>
    `${label}柱 ${p.ganZhi}${p.ganShiShen && p.ganShiShen !== '日主' ? `(干${p.ganShiShen})` : p.ganShiShen === '日主' ? '(日主)' : ''}`;
  const daYun = bazi.daYun
    .slice(0, 8)
    .map(d => `${d.startYear}起(${d.startAge}岁)${d.ganZhi}${d.ganShiShen ? `·${d.ganShiShen}运` : ''}`)
    .join('；');
  return [
    `四柱：${pillar('年', bazi.year)}、${pillar('月', bazi.month)}、${pillar('日', bazi.day)}、${pillar('时', bazi.hour)}`,
    `日主：${bazi.dayMaster}（${bazi.dayMasterElement}）`,
    `神煞(日支三合)：驿马在${bazi.shenSha.yima}、桃花在${bazi.shenSha.taohua}、华盖在${bazi.shenSha.huagai}、将星在${bazi.shenSha.jiangxing}`,
    `大运：${daYun}`,
  ].join('\n');
}

const SYSTEM = [
  '你是一位精于「应期验证法」的命理师，融通子平八字（《三命通会》《滴天髓》）与紫微斗数（倪海厦《天纪》体系：四化以本命年干为准、固定不动，不用飞星派）。',
  '你的任务不是下判语，而是设计一份**事件验证问卷**：通过用户已发生的关键事件来校准出生时间。',
  '严格遵守：',
  '1. 只依据给定的盘面事实推理，严禁编造盘中不存在的星曜/十神/神煞/事件。',
  '2. 每个问题标注 discriminative：',
  '   - true=判别性：该问题能区分不同时辰/时柱（如时辰会改变某年命宫所落宫位或吉凶）。判别性问题**必须可证伪**，且**措辞中性、不得出现盘面术语**（大限/大运/命宫/驿马/官星/桃花/煞/四化/化忌/冲 等一律不得出现），把依据只放进 reasoning。',
  '   - false=侧写：用于刻画性格/背景，可带置信，但**不得用人人都会认同的高基准率话术冒充命中**。',
  '3. confidence 为 0~1 的小数，表示你对该条成立的把握。',
  '4. 问题要具体、锚定到明确年份或人生阶段，避免空泛。reasoning 用一句话点明盘面依据（十神/星曜/神煞/大运）。',
  '5. 仅输出 JSON，不要任何额外文字或解释。',
].join('\n');

export function buildEventVerificationPrompt(
  ziwei: ZiweiChart,
  bazi: BaziChart,
  anchors: DiscriminativeAnchor[],
): { messages: ChatMessage[] } {
  const birth = ziwei.birthInfo;
  const genderText = birth.gender === 'male' ? '男' : '女';
  const corr = ziwei.solarTimeCorrection;
  const effHour = corr ? corr.correctedHour : birth.hour;
  const anchorText = anchors.length
    ? anchors.map(a => `${a.year}年(约${a.age}岁)`).join('、')
    : '（无明显时辰敏感年份）';

  const user = [
    '请基于以下命盘，生成一份事件验证问卷（应期验证法）。',
    '',
    '## 基本信息',
    `性别：${genderText}；公历生日：${birth.year}-${birth.month}-${birth.day}`,
    ziwei.unknownTime
      ? '出生时辰：不详（按子时排盘，时柱/命宫不可靠，本轮重在反推时辰）'
      : `出生时辰：${BRANCH_NAMES[effHour]}时${corr?.changed ? '(经真太阳时校正)' : ''}（已知，但需用事件验证是否准确、是否需修正时柱/日柱）`,
    `当前年龄：${ziwei.currentAge}（当前公历年约 ${birth.year + ziwei.currentAge}）`,
    '',
    '## 八字事实',
    baziFacts(bazi),
    '',
    '## 紫微十二宫主星',
    ziweiFacts(ziwei),
    '',
    '## 对时辰最敏感的年份（请优先在这些年附近设计「判别性」问题，因为不同时辰对它们的预测分歧最大）',
    anchorText,
    '',
    '## 输出要求（仅 JSON）',
    '先给 intro：用一两句说明时间精度的重要性（出生时间误差超过约 20~30 分钟可能改变时柱/日柱，影响后续判断），以及本轮要验证什么。',
    '再给 groups：按领域分组（建议含 家庭、学业、感情、情绪/状态、迁移/出国、事业、健康/伤病、财务 中若干个相关的），每组 1~3 题，全问卷共约 10~16 题。',
    '判别性问题尽量锚定到上面「时辰敏感年份」。每组至少尽量有一条判别性问题。',
    '',
    '严格输出如下 JSON 结构：',
    '{"intro":"...","groups":[{"domain":"family","title":"家庭","questions":[{"id":"q1","text":"...","discriminative":false,"confidence":0.7,"reasoning":"盘面依据一句话"}]}]}',
  ].join('\n');

  return { messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: user }] };
}

const VERDICT_SYSTEM = [
  '你是一位精于应期验证法的命理师。用户已回答了一份事件验证问卷。',
  '请据此给出**校准判断**，严守诚实：',
  '1. 只依据用户回答与给定盘面，不编造。',
  '2. 重点用「判别性」问题的命中/落空来判断时辰是否准确；侧写问题仅作旁证，命中不可当作时辰证据。',
  '3. 明确区分：哪些命中、哪些落空、哪些用户不确定。',
  '4. 仅输出 JSON，不要任何额外文字。',
  '',
  '输出结构：{"observations":[...],"verdict":"...markdown..."}',
  '- observations：从用户回答中抽取的**已证实**事件（用户答「对」或「部分」且能定到具体年份的才计入；「错」「不确定」「无具体年份」一律不计入）。每条 {year:公历年, kind:"area"|"direction", value}：',
  '  - kind=area 时 value 取其一：relationship(感情/婚姻)、career(事业/学业)、move(搬迁/远行/出国)、health(健康/伤病)、wealth(钱财)、family(家庭/置业)；取该年用户描述里**最主导**的一类。',
  '  - kind=direction 时 value 取 up(整体上行/顺)或 down(整体下行/挫)。',
  '  - 抽取要保守：宁缺勿滥，只放用户明确证实的。',
  '- verdict：simplified-Chinese markdown，含四节——时辰判断（含粗略可信度高/中/低）、命中小结（命中/落空/不确定）、下一轮建议、未来关键节点(2026-2036，标注盘面推演非预测)。',
].join('\n');

export function buildEventVerdictPrompt(
  ziwei: ZiweiChart,
  bazi: BaziChart,
  answered: { text: string; discriminative: boolean; reasoning: string; answer: string; tag?: string }[],
): { messages: ChatMessage[] } {
  const birth = ziwei.birthInfo;
  const corr = ziwei.solarTimeCorrection;
  const effHour = corr ? corr.correctedHour : birth.hour;
  const qa = answered
    .map((a, i) => `${i + 1}. [${a.discriminative ? '判别' : '侧写'}] ${a.text}\n   依据：${a.reasoning}\n   回答：${a.tag ? `(${a.tag}) ` : ''}${a.answer || '（未答）'}`)
    .join('\n');

  const user = [
    '## 命盘',
    `性别：${birth.gender === 'male' ? '男' : '女'}；公历：${birth.year}-${birth.month}-${birth.day}；当前排盘时辰：${ziwei.unknownTime ? '不详' : `${BRANCH_NAMES[effHour]}时`}`,
    `日主：${bazi.dayMaster}（${bazi.dayMasterElement}）；驿马在${bazi.shenSha.yima}、桃花在${bazi.shenSha.taohua}`,
    '',
    '## 问卷与回答',
    qa,
    '',
    '## verdict 字段应包含（markdown 四节）',
    '1. **时辰判断**：根据判别性问题的命中情况，当前排盘时辰是否可信？若可能有偏差，倾向哪个方向（更早/更晚/换相邻时辰），是否建议核对真太阳时 / 时柱、日柱。给粗略可信度（高/中/低）。',
    '2. **命中小结**：分别列出 命中 / 落空 / 不确定 的关键条目。',
    '3. **下一轮建议**：还需确认哪些事件能进一步缩小时辰范围。',
    '4. **未来关键节点（2026-2036）**：当前时辰假设下，简列事业/感情/财富的几个应期年份与性质（标注盘面推演、非预测）。',
    '',
    '注意：observations 与 verdict 都要给；observations 供机械时辰打分，务必只放用户已证实、带具体年份的事件。',
  ].join('\n');

  return { messages: [{ role: 'system', content: VERDICT_SYSTEM }, { role: 'user', content: user }] };
}
