import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

// 某命盘的校准历史（含探针与回答），按归属校验
export async function GET(request: Request, { params }: { params: Promise<{ chartRecordId: string }> }) {
  const { chartRecordId } = await params;
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get('clientId');
  if (!clientId || clientId.length < 8) return NextResponse.json({ error: 'clientId is required' }, { status: 400 });

  const record = await prisma.chartRecord.findFirst({ where: { id: chartRecordId, clientId }, select: { id: true } });
  if (!record) return NextResponse.json({ error: 'Chart not found' }, { status: 404 });

  const sessions = await prisma.calibrationSession.findMany({
    where: { chartRecordId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      mode: true,
      status: true,
      resultJson: true,
      createdAt: true,
      probes: {
        orderBy: { year: 'asc' },
        select: {
          id: true, year: true, age: true, theme: true, polarity: true, source: true,
          question: true, rationale: true,
          answer: { select: { response: true, note: true } },
        },
      },
    },
  });

  return NextResponse.json({ sessions });
}
