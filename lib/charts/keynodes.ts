/**
 * 未来关键节点（前瞻）
 *
 * 用**已确定时辰**的命盘，把校准同一套盘面规则向前推：未来若干年里，
 * 流年命宫行经的宫位 + 本命四化 / 桃花 / 天马 / 煞星聚集，给出「年份 + 性质 + 盘面依据」。
 *
 * 立场同项目其余部分：四化以本命年干为准、固定不动（倪海厦《天纪》体系，不引飞星派流年四化）。
 * 这是**透明的盘面强弱推演，非命运预测**；时辰不确定时不出节点（先校准时辰）。
 */

import type { ZiweiChart } from '@/lib/ziwei/types';

export type KeyNodeKind = 'turning' | 'opportunity' | 'caution' | 'relationship' | 'move' | 'health';

export interface KeyNode {
  year: number;
  age: number; // 约 = 公历年 − 出生年（与运势K线同口径）
  kind: KeyNodeKind;
  label: string; // 性质短语
  rationale: string; // 盘面依据
  palaceName?: string;
}

const SHA_STARS = ['擎羊', '陀罗', '火星', '铃星'];
const PEACH_STARS = ['红鸾', '天喜'];
const POS_SIHUA = new Set(['禄', '权', '科']);

const PALACE_LABEL: Record<string, string> = {
  命宫: '自身/方向',
  兄弟: '手足/合作',
  夫妻: '感情/婚姻',
  子女: '子女/创作',
  财帛: '财务',
  疾厄: '健康',
  迁移: '外出/环境',
  仆役: '人际/下属',
  交友: '人际/下属',
  官禄: '事业',
  田宅: '家庭/置业',
  福德: '心境/福分',
  父母: '长辈/文书',
};

function yearToBranch(year: number): number {
  return ((year - 4) % 12 + 12) % 12;
}

export function buildKeyNodes(chart: ZiweiChart, opts?: { years?: number; max?: number }): KeyNode[] {
  if (chart.unknownTime || chart.timeSource === 'unknown') return [];

  const years = opts?.years ?? 15;
  const max = opts?.max ?? 12;
  const birthYear = chart.birthInfo.year;
  const currentYear = birthYear + chart.currentAge;
  const fromYear = currentYear + 1;
  const toYear = currentYear + years;

  const byBranch = new Map(chart.palaces.map(p => [p.branch, p]));
  const nodes: KeyNode[] = [];
  const turningYears = new Set<number>();

  // 大限换限 → 阶段转折
  for (const dx of chart.daXians) {
    const y = birthYear + dx.startAge;
    if (y < fromYear || y > toYear) continue;
    turningYears.add(y);
    nodes.push({
      year: y,
      age: dx.startAge,
      kind: 'turning',
      label: '进入新大限 · 阶段转折',
      palaceName: dx.palaceName,
      rationale: `${dx.startAge} 岁起行${dx.palaceName}大限，十年主题切换，前后一两年常见环境/角色变动。`,
    });
  }

  // 逐年：流年命宫所落宫位的本命四化 / 桃花 / 天马 / 煞星
  for (let year = fromYear; year <= toYear; year++) {
    if (turningYears.has(year)) continue; // 换限年已有转折节点
    const palace = byBranch.get(yearToBranch(year));
    if (!palace) continue;
    const age = year - birthYear;
    const label = PALACE_LABEL[palace.name] ?? '运势';

    const ji = palace.stars.find(s => s.siHua === '忌');
    const pos = palace.stars.find(s => s.siHua && POS_SIHUA.has(s.siHua));
    const peach = palace.stars.filter(s => PEACH_STARS.includes(s.name));
    const tianma = palace.stars.some(s => s.name === '天马');
    const sha = palace.stars.filter(s => SHA_STARS.includes(s.name));

    // 单年取一个最值得提示的节点（化忌 > 吉化 > 桃花 > 天马 > 煞聚集）
    if (ji) {
      nodes.push({
        year, age, kind: 'caution', palaceName: palace.name,
        label: `${label} · 留意`,
        rationale: `流年命宫行经${palace.name}，逢${ji.name}化忌，该方面易有阻滞/操心，宜稳守。`,
      });
    } else if (pos) {
      nodes.push({
        year, age, kind: 'opportunity', palaceName: palace.name,
        label: `${label} · 机遇`,
        rationale: `流年命宫行经${palace.name}，逢${pos.name}化${pos.siHua}（吉化），该方面较有进展/机会。`,
      });
    } else if (peach.length) {
      nodes.push({
        year, age, kind: 'relationship', palaceName: palace.name,
        label: '感情 · 桃花年',
        rationale: `流年命宫行经${palace.name}（坐${peach.map(s => s.name).join('、')}），主感情/人缘机会。`,
      });
    } else if (tianma) {
      nodes.push({
        year, age, kind: 'move', palaceName: palace.name,
        label: '驿动 · 远行/变动',
        rationale: `流年命宫行经${palace.name}（坐天马），主搬迁/远行/环境变动。`,
      });
    } else if (sha.length >= 2) {
      nodes.push({
        year, age, kind: 'health', palaceName: palace.name,
        label: `${label} · 低谷窗`,
        rationale: `流年命宫行经${palace.name}，会${sha.length}颗煞星（${sha.map(s => s.name).join('、')}），宜防压力/健康/意外。`,
      });
    }
  }

  return nodes.sort((a, b) => a.year - b.year).slice(0, max);
}
