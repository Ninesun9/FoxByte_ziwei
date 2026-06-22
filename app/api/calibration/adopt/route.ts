import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { generateChart } from '@/lib/ziwei/algorithm';
import { buildChartSummary } from '@/lib/charts/summary';
import { birthInfoFromRecord, toJson } from '@/lib/calibration/service';

interface AdoptBody {
  clientId?: string;
  sessionId?: string;
  hour?: number;
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const { clientId, sessionId, hour } = (await request.json()) as AdoptBody;
    if (!clientId || clientId.length < 8) return err('clientId is required', 400);
    if (!sessionId) return err('sessionId is required', 400);
    if (typeof hour !== 'number' || hour < 0 || hour > 11) return err('hour must be 0-11', 400);

    const session = await prisma.calibrationSession.findUnique({
      where: { id: sessionId },
      include: {
        chartRecord: {
          select: {
            clientId: true, name: true, gender: true, year: true, month: true,
            day: true, hour: true, unknownTime: true, province: true, city: true, longitude: true,
          },
        },
      },
    });
    if (!session || session.chartRecord.clientId !== clientId) return err('Session not found', 404);

    // 以选定时辰新建命盘（原记录不可变）
    const birth = birthInfoFromRecord(session.chartRecord, hour);
    const chart = generateChart(birth);
    const summary = buildChartSummary(chart);
    const r = session.chartRecord;
    const created = await prisma.chartRecord.create({
      data: {
        clientId,
        name: r.name,
        gender: r.gender,
        year: r.year,
        month: r.month,
        day: r.day,
        hour,
        unknownTime: false,
        province: r.province,
        city: r.city,
        longitude: r.longitude,
        chartJson: toJson(chart),
        summaryJson: toJson(summary),
      },
      select: { id: true },
    });

    await prisma.calibrationSession.update({ where: { id: sessionId }, data: { status: 'adopted' } });
    await writeApiLog({ route: '/api/calibration/adopt', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    return NextResponse.json({ chartId: created.id, chart });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Calibration adopt failed';
    await writeApiLog({ route: '/api/calibration/adopt', method: 'POST', statusCode: 400, durationMs: Date.now() - startedAt, errorSummary: message });
    return err(message, 400);
  }
}

function err(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
