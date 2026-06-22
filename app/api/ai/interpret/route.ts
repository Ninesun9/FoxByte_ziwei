import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { checkRateLimit, rateLimitKey } from '@/lib/api/rate-limit';
import { resolveProvider } from '@/lib/ai/providers';
import { buildInterpretationPrompt } from '@/lib/ai/prompt';
import { createThinkFilter, streamChatCompletion, type TokenUsage } from '@/lib/ai/stream';
import { buildChartSummary, type ChartSummary } from '@/lib/charts/summary';
import type { ZiweiChart } from '@/lib/ziwei/types';

interface InterpretBody {
  clientId?: string;
  chartRecordId?: string;
  model?: string;
  topic?: string;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  let body: InterpretBody;
  try {
    body = (await request.json()) as InterpretBody;
  } catch {
    return jsonError('Invalid request body', 400);
  }

  const { clientId, chartRecordId, model, topic } = body;
  if (!clientId || clientId.length < 8) return jsonError('clientId is required', 400);
  if (!chartRecordId) return jsonError('chartRecordId is required', 400);
  if (!model) return jsonError('model is required', 400);

  // AI 解读走外部计费接口，限更紧：每 IP+clientId 每分钟 6 次。
  const rate = checkRateLimit(rateLimitKey('/api/ai/interpret', request, clientId), { limit: 6, windowMs: 60_000 });
  if (!rate.allowed) {
    await writeApiLog({ route: '/api/ai/interpret', method: 'POST', statusCode: 429, durationMs: Date.now() - startedAt, errorSummary: 'rate limited' });
    return new Response(JSON.stringify({ error: '解读请求过于频繁，请稍后再试' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': String(rate.retryAfterSec) },
    });
  }

  // 解析 provider（未配置/未知模型直接拒绝，不进入流式）
  let provider;
  try {
    provider = resolveProvider(model);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Model unavailable', 400);
  }

  // 校验命盘归属
  const record = await prisma.chartRecord.findFirst({ where: { id: chartRecordId, clientId } });
  if (!record) return jsonError('Chart not found', 404);

  const chart = record.chartJson as unknown as ZiweiChart;
  const summary =
    (record.summaryJson as unknown as ChartSummary | null) ?? buildChartSummary(chart);
  const cleanTopic = topic?.trim() || undefined;

  // 软侧重：若用户做过主题校准（emphasis），取最近一次已确认的主题注入解读 prompt。
  const emphasisSession = await prisma.calibrationSession.findFirst({
    where: { chartRecordId, mode: 'emphasis', status: 'answered' },
    orderBy: { updatedAt: 'desc' },
    select: { resultJson: true },
  });
  const confirmedThemes = Array.isArray(
    (emphasisSession?.resultJson as { confirmedThemes?: unknown } | null)?.confirmedThemes,
  )
    ? ((emphasisSession!.resultJson as { confirmedThemes: string[] }).confirmedThemes)
    : undefined;

  const { system, user } = buildInterpretationPrompt(chart, summary, cleanTopic, confirmedThemes);

  // 建会话 + 落用户消息
  const session = await prisma.aiSession.create({
    data: { chartRecordId, model: provider.id, topic: cleanTopic, status: 'active' },
    select: { id: true },
  });
  await prisma.aiMessage.create({
    data: { sessionId: session.id, role: 'user', content: cleanTopic ?? '（整体命盘解读）' },
  });

  const encoder = new TextEncoder();
  let full = '';
  let usage: TokenUsage | undefined;

  const thinkFilter = createThinkFilter();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of streamChatCompletion(provider, [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ], request.signal)) {
          if (chunk.usage) usage = chunk.usage;
          if (chunk.delta) {
            const visible = thinkFilter.feed(chunk.delta);
            if (visible) {
              full += visible;
              controller.enqueue(encoder.encode(visible));
            }
          }
        }
        const tail = thinkFilter.flush();
        if (tail) {
          full += tail;
          controller.enqueue(encoder.encode(tail));
        }
        controller.close();
        await finalize('done');
        await writeApiLog({ route: '/api/ai/interpret', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'AI stream failed';
        // 把错误也推给前端，避免静默空白
        controller.enqueue(encoder.encode(`\n\n[解读中断] ${message}`));
        controller.close();
        await finalize('error');
        await writeApiLog({ route: '/api/ai/interpret', method: 'POST', statusCode: 502, durationMs: Date.now() - startedAt, errorSummary: message });
      }
    },
  });

  async function finalize(status: string) {
    if (full) {
      await prisma.aiMessage.create({
        data: {
          sessionId: session.id,
          role: 'assistant',
          content: full,
          tokenUsage: usage ? (usage as unknown as Prisma.InputJsonValue) : undefined,
        },
      });
    }
    await prisma.aiSession.update({ where: { id: session.id }, data: { status } });
  }

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Session-Id': session.id,
    },
  });
}

function jsonError(message: string, status: number) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
