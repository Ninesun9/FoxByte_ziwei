import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { checkRateLimit, rateLimitKey } from '@/lib/api/rate-limit';
import { buildBaziChart } from '@/lib/bazi/engine';
import { buildRectifyProbes } from '@/lib/calibration/rectify';
import { birthInfoFromRecord, rectifyBirthFromRecord, toJson } from '@/lib/calibration/service';
import { resolveProvider } from '@/lib/ai/providers';
import { collectChat, extractJson } from '@/lib/ai/stream';
import { buildEventVerificationPrompt, type DiscriminativeAnchor, type EventQuestionnaire } from '@/lib/ai/calibration-prompt';
import type { ZiweiChart } from '@/lib/ziwei/types';

interface StartBody {
  clientId?: string;
  chartRecordId?: string;
  model?: string;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const { clientId, chartRecordId, model } = (await request.json()) as StartBody;
    if (!clientId || clientId.length < 8) return err('clientId is required', 400);
    if (!chartRecordId) return err('chartRecordId is required', 400);
    if (!model) return err('model is required', 400);

    // AI 计费接口，限流最紧
    const limit = checkRateLimit(rateLimitKey('/api/calibration/ai-start', request, clientId), { limit: 6, windowMs: 60_000 });
    if (!limit.allowed) {
      await writeApiLog({ route: '/api/calibration/ai-start', method: 'POST', statusCode: 429, durationMs: Date.now() - startedAt, errorSummary: 'rate limited' });
      return NextResponse.json({ error: '请求过于频繁，请稍后再试' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
    }

    const record = await prisma.chartRecord.findFirst({ where: { id: chartRecordId, clientId } });
    if (!record) return err('Chart not found', 404);

    const ziwei = record.chartJson as unknown as ZiweiChart;
    const bazi = buildBaziChart(birthInfoFromRecord(record));

    // 规则定锚：对时辰最敏感的年份（去重）
    const seen = new Set<number>();
    const anchors: DiscriminativeAnchor[] = [];
    for (const p of buildRectifyProbes(rectifyBirthFromRecord(record))) {
      if (seen.has(p.year)) continue;
      seen.add(p.year);
      anchors.push({ year: p.year, age: p.age, hint: p.rationale });
    }

    const provider = resolveProvider(model);
    const { messages } = buildEventVerificationPrompt(ziwei, bazi, anchors);
    // 分组问卷 JSON 较长，提高 token 上限避免被截断成非法 JSON
    const { text } = await collectChat(provider, messages, { maxTokens: Math.max(provider.maxTokens, 4000) });

    let questionnaire: EventQuestionnaire;
    try {
      questionnaire = extractJson<EventQuestionnaire>(text);
    } catch {
      return err('AI 返回格式异常，请重试或换模型', 502);
    }
    const groups = Array.isArray(questionnaire.groups) ? questionnaire.groups : [];
    const flat = groups.flatMap(g =>
      (g.questions ?? []).map(q => ({
        title: g.title || g.domain || '其它',
        domain: g.domain || 'turning',
        text: String(q.text ?? '').slice(0, 400),
        discriminative: Boolean(q.discriminative),
        confidence: typeof q.confidence === 'number' ? Math.max(0, Math.min(1, q.confidence)) : 0.5,
        reasoning: String(q.reasoning ?? '').slice(0, 300),
      })),
    ).filter(q => q.text);
    if (flat.length === 0) return err('AI 未生成有效问题，请重试', 502);

    const session = await prisma.calibrationSession.create({
      data: {
        chartRecordId,
        mode: 'event',
        status: 'open',
        resultJson: toJson({ intro: String(questionnaire.intro ?? '').slice(0, 600), model }),
        probes: {
          create: flat.map(q => ({
            year: 0,
            age: 0,
            theme: q.domain,
            polarity: 'neutral',
            source: 'ziwei',
            kind: 'event',
            options: toJson({ title: q.title, discriminative: q.discriminative, confidence: q.confidence }),
            question: q.text,
            rationale: q.reasoning,
          })),
        },
      },
      select: {
        id: true,
        probes: { select: { id: true, theme: true, kind: true, options: true, question: true, rationale: true }, orderBy: { createdAt: 'asc' } },
      },
    });

    await writeApiLog({ route: '/api/calibration/ai-start', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    return NextResponse.json({
      sessionId: session.id,
      intro: String(questionnaire.intro ?? '').slice(0, 600),
      questions: session.probes.map(p => {
        const opt = (p.options ?? {}) as { title?: string; discriminative?: boolean; confidence?: number };
        return {
          id: p.id,
          title: opt.title ?? '其它',
          discriminative: Boolean(opt.discriminative),
          confidence: typeof opt.confidence === 'number' ? opt.confidence : 0.5,
          text: p.question,
          reasoning: p.rationale,
        };
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI calibration start failed';
    await writeApiLog({ route: '/api/calibration/ai-start', method: 'POST', statusCode: 500, durationMs: Date.now() - startedAt, errorSummary: message });
    return err(message, 500);
  }
}

function err(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
