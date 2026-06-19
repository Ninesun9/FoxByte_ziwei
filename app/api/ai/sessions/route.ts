import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

// 列出某命盘已有的解读会话及消息（用于切换命盘时回显历史）
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get('clientId');
  const chartRecordId = searchParams.get('chartRecordId');
  if (!clientId || clientId.length < 8) return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
  if (!chartRecordId) return NextResponse.json({ error: 'chartRecordId is required' }, { status: 400 });

  // 归属校验：命盘必须属于该 clientId
  const record = await prisma.chartRecord.findFirst({ where: { id: chartRecordId, clientId }, select: { id: true } });
  if (!record) return NextResponse.json({ error: 'Chart not found' }, { status: 404 });

  const sessions = await prisma.aiSession.findMany({
    where: { chartRecordId },
    orderBy: { updatedAt: 'desc' },
    select: {
      id: true,
      model: true,
      topic: true,
      status: true,
      createdAt: true,
      messages: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, role: true, content: true, createdAt: true },
      },
    },
  });

  return NextResponse.json({ sessions });
}
