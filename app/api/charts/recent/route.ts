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
    select: {
      id: true,
      name: true,
      gender: true,
      year: true,
      month: true,
      day: true,
      hour: true,
      unknownTime: true,
      city: true,
      summaryJson: true,
      createdAt: true,
    },
  });

  return NextResponse.json({ records });
}
