import { describe, expect, it } from 'vitest';
import { buildInterpretationPrompt } from '@/lib/ai/prompt';
import { createThinkFilter, parseSseData } from '@/lib/ai/stream';
import { buildChartSummary } from '@/lib/charts/summary';
import { generateChart } from '@/lib/ziwei/algorithm';

describe('buildInterpretationPrompt', () => {
  const chart = generateChart({ year: 1990, month: 5, day: 12, hour: 4, gender: 'male' });
  const summary = buildChartSummary(chart);

  it('embeds chart facts and twelve palaces', () => {
    const { system, user } = buildInterpretationPrompt(chart, summary);
    expect(system).toContain('紫微斗数');
    expect(user).toContain('五行局');
    expect(user).toContain(summary.mingGongName);
    expect(user).toContain('十二宫主星');
    expect(user).toContain('出生时辰：辰时'); // hour:4 -> 辰
  });

  it('focuses on a topic when provided', () => {
    const { user } = buildInterpretationPrompt(chart, summary, '事业');
    expect(user).toContain('用户重点关注');
    expect(user).toContain('事业');
  });

  it('adds a caveat when the birth time is unknown', () => {
    const unknown = generateChart({ year: 1990, month: 5, day: 12, hour: 0, gender: 'male', unknownTime: true });
    const { user } = buildInterpretationPrompt(unknown, buildChartSummary(unknown));
    expect(user).toContain('时辰不详');
    expect(user).not.toContain('出生时辰'); // unknown time must not assert a 时辰
  });

  it('reports the true-solar-corrected hour, not the raw input', () => {
    // longitude 90° pulls 午(6) earlier to 巳(5); prompt must report 巳 + the correction note
    const corrected = generateChart({ year: 1990, month: 5, day: 12, hour: 6, gender: 'male', longitude: 90 });
    expect(corrected.solarTimeCorrection?.changed).toBe(true);
    const { user } = buildInterpretationPrompt(corrected, buildChartSummary(corrected));
    expect(user).toContain('出生时辰：巳时');
    expect(user).toContain('真太阳时校正');
    expect(user).not.toContain('出生时辰：午时');
  });

  it('injects confirmed emphasis themes with an anti-fabrication guardrail', () => {
    const { user } = buildInterpretationPrompt(chart, summary, undefined, ['career', 'relationship']);
    expect(user).toContain('已确认侧重主题');
    expect(user).toContain('事业');
    expect(user).toContain('感情'); // THEME_LABEL.relationship
    expect(user).toContain('严禁据此编造');
  });

  it('omits the emphasis section when no themes are confirmed', () => {
    expect(buildInterpretationPrompt(chart, summary, undefined, []).user).not.toContain('已确认侧重主题');
    expect(buildInterpretationPrompt(chart, summary).user).not.toContain('已确认侧重主题');
  });

  it('ignores unknown theme keys without emitting an empty section', () => {
    const { user } = buildInterpretationPrompt(chart, summary, undefined, ['not-a-theme']);
    expect(user).not.toContain('已确认侧重主题');
  });
});

describe('parseSseData', () => {
  it('extracts content deltas', () => {
    expect(parseSseData('{"choices":[{"delta":{"content":"你好"}}]}')).toEqual({ delta: '你好', usage: undefined });
  });

  it('returns null for the [DONE] sentinel and malformed json', () => {
    expect(parseSseData('[DONE]')).toBeNull();
    expect(parseSseData('not-json')).toBeNull();
  });

  it('captures usage from the final chunk', () => {
    const chunk = parseSseData('{"choices":[{"delta":{}}],"usage":{"prompt_tokens":10,"completion_tokens":20,"total_tokens":30}}');
    expect(chunk?.usage).toEqual({ promptTokens: 10, completionTokens: 20, totalTokens: 30 });
  });
});

describe('createThinkFilter', () => {
  function run(parts: string[]): string {
    const f = createThinkFilter();
    return parts.map(p => f.feed(p)).join('') + f.flush();
  }

  it('removes a think block delivered in one chunk', () => {
    expect(run(['<think>推理</think>正文'])).toBe('正文');
  });

  it('removes a think block split across chunks (including the tags)', () => {
    expect(run(['<thi', 'nk>推理过程', '继续</thi', 'nk>真', '正答案'])).toBe('真正答案');
  });

  it('passes through plain text untouched', () => {
    expect(run(['你好', '世界'])).toBe('你好世界');
  });

  it('drops an unterminated think block on flush', () => {
    expect(run(['正文<think>未闭合的推理'])).toBe('正文');
  });
});
