import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get('clientId');
  if (!clientId || clientId.length < 8) {
    return NextResponse.json({ error: 'clientId is required' }, { status: 400 });
  }

  const record = await prisma.chartRecord.findFirst({
    where: { id, clientId },
  });
  if (!record) {
    return NextResponse.json({ error: 'Chart not found' }, { status: 404 });
  }

  return NextResponse.json({
    record: {
      id: record.id,
      name: record.name,
      gender: record.gender,
      year: record.year,
      month: record.month,
      day: record.day,
      hour: record.hour,
      unknownTime: record.unknownTime,
      province: record.province,
      city: record.city,
      longitude: record.longitude,
      chart: record.chartJson,
      summary: record.summaryJson,
      createdAt: record.createdAt,
    },
  });
}
