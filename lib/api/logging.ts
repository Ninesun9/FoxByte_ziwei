import { prisma } from '@/lib/db/prisma';

export async function writeApiLog(input: {
  route: string;
  method: string;
  statusCode: number;
  durationMs: number;
  errorSummary?: string;
}) {
  try {
    await prisma.apiLog.create({ data: input });
  } catch {
    return;
  }
}
