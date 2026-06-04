import { NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { buildChartSummary } from '@/lib/charts/summary';
import { parseBirthInput } from '@/lib/validation/birth';
import { generateChart } from '@/lib/ziwei/algorithm';

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const input = parseBirthInput(await request.json());
    const chart = generateChart(input);
    const summary = buildChartSummary(chart);
    const record = await prisma.chartRecord.create({
      data: {
        clientId: input.clientId,
        name: input.name,
        gender: input.gender,
        year: input.year,
        month: input.month,
        day: input.day,
        hour: input.hour,
        unknownTime: input.unknownTime,
        province: input.province,
        city: input.city,
        longitude: input.longitude,
        chartJson: toPrismaJson(chart),
        summaryJson: toPrismaJson(summary),
      },
      select: { id: true },
    });
    await writeApiLog({ route: '/api/charts', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    return NextResponse.json({ chartId: record.id, chart });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Chart generation failed';
    await writeApiLog({
      route: '/api/charts',
      method: 'POST',
      statusCode: 400,
      durationMs: Date.now() - startedAt,
      errorSummary: message,
    });
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
