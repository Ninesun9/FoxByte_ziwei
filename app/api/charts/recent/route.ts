import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get('clientId');
  if (!clientId || clientId.length < 8) {
    return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
  }

  const records = await prisma.chartRecord.findMany({
    where: { clientId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    // 仅取前端 RecentChartRow 实际渲染的字段；summaryJson 较大且未用，不再随列表传输。
    select: {
      id: true,
      name: true,
      gender: true,
      year: true,
      month: true,
      day: true,
      hour: true,
      city: true,
    },
  });

  return NextResponse.json({ records });
}
