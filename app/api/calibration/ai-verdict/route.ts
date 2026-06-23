import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { checkRateLimit, rateLimitKey } from '@/lib/api/rate-limit';
import { buildBaziChart } from '@/lib/bazi/engine';
import { rectifyFromObservations, type EventObservation } from '@/lib/calibration/rectify';
import { birthInfoFromRecord, rectifyBirthFromRecord, toJson } from '@/lib/calibration/service';
import { resolveProvider } from '@/lib/ai/providers';
import { collectChat, extractJson } from '@/lib/ai/stream';
import { buildEventVerdictPrompt } from '@/lib/ai/calibration-prompt';
import type { ZiweiChart } from '@/lib/ziwei/types';

interface VerdictJson {
  observations?: { year?: number; kind?: string; value?: string }[];
  verdict?: string;
}

interface VerdictBody {
  clientId?: string;
  sessionId?: string;
  model?: string;
  answers?: { probeId: string; answer?: string; tag?: string }[];
}

const TAGS = new Set(['对', '错', '部分', '不确定']);

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const { clientId, sessionId, model, answers } = (await request.json()) as VerdictBody;
    if (!clientId || clientId.length < 8) return err('clientId is required', 400);
    if (!sessionId) return err('sessionId is required', 400);
    if (!model) return err('model is required', 400);
    if (!Array.isArray(answers) || answers.length === 0) return err('answers are required', 400);

    const limit = checkRateLimit(rateLimitKey('/api/calibration/ai-verdict', request, clientId), { limit: 6, windowMs: 60_000 });
    if (!limit.allowed) {
      await writeApiLog({ route: '/api/calibration/ai-verdict', method: 'POST', statusCode: 429, durationMs: Date.now() - startedAt, errorSummary: 'rate limited' });
      return NextResponse.json({ error: '请求过于频繁，请稍后再试' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
    }

    const session = await prisma.calibrationSession.findUnique({
      where: { id: sessionId },
      include: {
        probes: true,
        chartRecord: {
          select: { clientId: true, name: true, gender: true, year: true, month: true, day: true, hour: true, unknownTime: true, province: true, city: true, longitude: true, chartJson: true },
        },
      },
    });
    if (!session || session.chartRecord.clientId !== clientId) return err('Session not found', 404);
    if (session.mode !== 'event') return err('Not an event session', 400);

    const probeById = new Map(session.probes.map(p => [p.id, p]));
    const accepted = answers.filter(a => probeById.has(a.probeId) && ((a.answer && a.answer.trim()) || (a.tag && TAGS.has(a.tag))));
    if (accepted.length === 0) return err('No valid answers', 400);

    await prisma.$transaction(
      accepted.map(a =>
        prisma.calibrationAnswer.upsert({
          where: { probeId: a.probeId },
          create: { probeId: a.probeId, response: 'answered', choice: a.tag && TAGS.has(a.tag) ? a.tag : null, note: a.answer?.slice(0, 500) },
          update: { response: 'answered', choice: a.tag && TAGS.has(a.tag) ? a.tag : null, note: a.answer?.slice(0, 500) },
        }),
      ),
    );

    const ziwei = session.chartRecord.chartJson as unknown as ZiweiChart;
    const bazi = buildBaziChart(birthInfoFromRecord(session.chartRecord));
    const answered = accepted.map(a => {
      const probe = probeById.get(a.probeId)!;
      const opt = (probe.options ?? {}) as { discriminative?: boolean };
      return {
        text: probe.question,
        discriminative: Boolean(opt.discriminative),
        reasoning: probe.rationale,
        answer: a.answer?.trim() ?? '',
        tag: a.tag && TAGS.has(a.tag) ? a.tag : undefined,
      };
    });

    const provider = resolveProvider(model);
    const { messages } = buildEventVerdictPrompt(ziwei, bazi, answered);
    // verdict 含 observations + 多节 markdown，提高 token 上限避免截断
    const { text } = await collectChat(provider, messages, { maxTokens: Math.max(provider.maxTokens, 4000) });
    if (!text) return err('AI 未返回结果，请重试', 502);

    // 解析 AI 输出：{observations, verdict}。容错——解析失败则退回纯文本判断。
    let verdict = text;
    let observations: EventObservation[] = [];
    try {
      const parsed = extractJson<VerdictJson>(text);
      if (typeof parsed.verdict === 'string' && parsed.verdict.trim()) verdict = parsed.verdict.trim();
      observations = (parsed.observations ?? [])
        .filter(o => typeof o?.year === 'number' && (o.kind === 'area' || o.kind === 'direction') && typeof o.value === 'string')
        .map(o => ({ year: o.year as number, kind: o.kind as 'area' | 'direction', value: o.value as string }));
    } catch {
      // 保留 verdict=原文
    }

    // 深度融合：把结构化观测喂给机械时辰反推 → 数值化时辰排名
    const rectify = rectifyFromObservations(rectifyBirthFromRecord(session.chartRecord), observations);

    const prevResult = (session.resultJson ?? {}) as Record<string, unknown>;
    await prisma.calibrationSession.update({
      where: { id: sessionId },
      data: { status: 'answered', resultJson: toJson({ ...prevResult, verdict, observations, rectify }) },
    });

    await writeApiLog({ route: '/api/calibration/ai-verdict', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    return NextResponse.json({ verdict, observations, ...rectify });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'AI calibration verdict failed';
    await writeApiLog({ route: '/api/calibration/ai-verdict', method: 'POST', statusCode: 500, durationMs: Date.now() - startedAt, errorSummary: message });
    return err(message, 500);
  }
}

function err(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
