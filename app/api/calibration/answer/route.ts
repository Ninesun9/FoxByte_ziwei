import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { rectifyHour } from '@/lib/calibration/rectify';
import { rectifyBirthFromRecord, toJson } from '@/lib/calibration/service';
import type { AnswerResponse, CalibrationAnswerInput } from '@/lib/calibration/scoring';
import type { ProbeTheme } from '@/lib/calibration/probes';

const VALID: AnswerResponse[] = ['hit', 'miss', 'partial', 'unknown'];

interface AnswerBody {
  clientId?: string;
  sessionId?: string;
  answers?: { probeId: string; response: AnswerResponse; note?: string }[];
}

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const { clientId, sessionId, answers } = (await request.json()) as AnswerBody;
    if (!clientId || clientId.length < 8) return err('clientId is required', 400);
    if (!sessionId) return err('sessionId is required', 400);
    if (!Array.isArray(answers) || answers.length === 0) return err('answers are required', 400);

    const session = await prisma.calibrationSession.findUnique({
      where: { id: sessionId },
      include: {
        probes: true,
        chartRecord: {
          select: {
            clientId: true, name: true, gender: true, year: true, month: true,
            day: true, hour: true, unknownTime: true, province: true, city: true, longitude: true,
          },
        },
      },
    });
    if (!session || session.chartRecord.clientId !== clientId) return err('Session not found', 404);

    const probeById = new Map(session.probes.map(p => [p.id, p]));
    const accepted = answers.filter(a => probeById.has(a.probeId) && VALID.includes(a.response));
    if (accepted.length === 0) return err('No valid answers', 400);

    // 落库（probeId 唯一 → upsert）
    await prisma.$transaction(
      accepted.map(a =>
        prisma.calibrationAnswer.upsert({
          where: { probeId: a.probeId },
          create: { probeId: a.probeId, response: a.response, note: a.note?.slice(0, 500) },
          update: { response: a.response, note: a.note?.slice(0, 500) },
        }),
      ),
    );

    const reveal = session.probes.map(p => ({ id: p.id, year: p.year, age: p.age, theme: p.theme, rationale: p.rationale }));

    if (session.mode === 'rectify') {
      const scoringAnswers: CalibrationAnswerInput[] = accepted.map(a => {
        const probe = probeById.get(a.probeId)!;
        return { year: probe.year, theme: probe.theme as ProbeTheme, response: a.response };
      });
      const result = rectifyHour(rectifyBirthFromRecord(session.chartRecord), scoringAnswers);
      await prisma.calibrationSession.update({
        where: { id: sessionId },
        data: { status: 'answered', resultJson: toJson(result) },
      });
      await writeApiLog({ route: '/api/calibration/answer', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
      return NextResponse.json({ mode: 'rectify', ...result, probes: reveal });
    }

    // emphasis：汇总已确认主题（仅 hit/partial 计入，防确认偏误只取可证伪确认）
    const confirmedThemes = [
      ...new Set(
        accepted
          .filter(a => a.response === 'hit' || a.response === 'partial')
          .map(a => probeById.get(a.probeId)!.theme),
      ),
    ];
    await prisma.calibrationSession.update({
      where: { id: sessionId },
      data: { status: 'answered', resultJson: toJson({ confirmedThemes }) },
    });
    await writeApiLog({ route: '/api/calibration/answer', method: 'POST', statusCode: 200, durationMs: Date.now() - startedAt });
    return NextResponse.json({ mode: 'emphasis', confirmedThemes, probes: reveal });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Calibration answer failed';
    await writeApiLog({ route: '/api/calibration/answer', method: 'POST', statusCode: 400, durationMs: Date.now() - startedAt, errorSummary: message });
    return err(message, 400);
  }
}

function err(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}
