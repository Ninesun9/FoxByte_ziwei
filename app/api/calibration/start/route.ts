import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { checkRateLimit, rateLimitKey } from '@/lib/api/rate-limit';
import { buildBaziChart } from '@/lib/bazi/engine';
import { buildProbes } from '@/lib/calibration/probes';
import { buildRectifyProbes } from '@/lib/calibration/rectify';
import { birthInfoFromRecord, rectifyBirthFromRecord, toJson } from '@/lib/calibration/service';
import type { ZiweiChart } from '@/lib/ziwei/types';

interface StartBody {
  clientId?: string;
  chartRecordId?: string;
  mode?: 'rectify' | 'emphasis';
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const { clientId, chartRecordId, mode } = (await request.json()) as StartBody;
    if (!clientId || clientId.length < 8) return err('clientId is required', 400);
    if (!chartRecordId) return err('chartRecordId is required', 400);
    if (mode !== 'rectify' && mode !== 'emphasis') return err('mode must be rectify or emphasis', 400);

    const limit = checkRateLimit(rateLimitKey('/api/calibration/start', request, clientId), { limit: 20, windowMs: 60_000 });
    if (!limit.allowed) {
      await writeApiLog({ route: '/api/calibration/start', method: 'POST', statusCode: 429, durationMs: Date.now() - startedAt, errorSummary: 'rate limited' });
      return NextResponse.json({ error: '请求过于频繁，请稍后再试' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } });
    }

    const record = await prisma.chartRecord.findFirst({ where: { id: chartRecordId, clientId } });
    if (!record) return err('Chart not found', 404);

    // 生成探针
    const probes =
      mode === 'rectify'
        ? buildRectifyProbes(rectifyBirthFromRecord(record))
        : buildProbes(record.chartJson as unknown as ZiweiChart, buildBaziChart(birthInfoFromRecord(record)));

    if (probes.length === 0) return err('Not enough chart signal to build calibration probes', 422);

    const session = await prisma.calibrationSession.create({
      data: {
        chartRecordId,
        mode,
        status: 'open',
        probes: {
          create: probes.map(p => ({
            year: p.year,
            age: p.age,
            theme: p.theme,
            polarity: p.polarity,
            source: p.source,
            kind: p.kind,
            options: p.options ? toJson(p.options) : undefined,
            question: p.question,
            rationale: p.rationale,
          })),
        },
      },
      select: {
        id: true,
        probes: { select: { id: true, year: true, age: true, theme: true, kind: true, options: true, question: true } },
      },
    });

    await writeApiLog({ route: '/api/calibration/start', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    // 先答后揭：不返回 rationale
    return NextResponse.json({ sessionId: session.id, mode, probes: session.probes });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Calibration start failed';
    await writeApiLog({ route: '/api/calibration/start', method: 'POST', statusCode: 400, durationMs: Date.now() - startedAt, errorSummary: message });
    return err(message, 400);
  }
}

function err(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
