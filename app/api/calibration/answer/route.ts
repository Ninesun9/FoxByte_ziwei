import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { writeApiLog } from '@/lib/api/logging';
import { rectifyHour } from '@/lib/calibration/rectify';
import { rectifyBirthFromRecord, toJson } from '@/lib/calibration/service';
import type { AnswerResponse, CalibrationAnswerInput } from '@/lib/calibration/scoring';
import type { ProbeTheme, ProbeKind } from '@/lib/calibration/probes';

const VALID: AnswerResponse[] = ['hit', 'miss', 'partial', 'unknown'];
const AREA_VALUES = new Set(['relationship', 'career', 'move', 'health', 'wealth', 'family', 'none']);
const DIRECTION_VALUES = new Set(['up', 'down', 'flat']);

interface AnswerBody {
  clientId?: string;
  sessionId?: string;
  answers?: { probeId: string; response?: AnswerResponse; choice?: string; note?: string }[];
}

function isValidChoice(kind: string, choice?: string): boolean {
  if (typeof choice !== 'string') return false;
  if (kind === 'area') return AREA_VALUES.has(choice);
  if (kind === 'direction') return DIRECTION_VALUES.has(choice);
  return false;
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
    const isChoiceKind = (kind: string) => kind === 'area' || kind === 'direction';
    const accepted = answers.filter(a => {
      const probe = probeById.get(a.probeId);
      if (!probe) return false;
      return isChoiceKind(probe.kind)
        ? isValidChoice(probe.kind, a.choice)
        : a.response !== undefined && VALID.includes(a.response);
    });
    if (accepted.length === 0) return err('No valid answers', 400);

    // 落库（probeId 唯一 → upsert）。强迫选择/方向题 response 存占位 'choice'，真值在 choice 列。
    await prisma.$transaction(
      accepted.map(a => {
        const probe = probeById.get(a.probeId)!;
        const choiceKind = isChoiceKind(probe.kind);
        const response = choiceKind ? 'choice' : a.response!;
        const choice = choiceKind ? a.choice! : null;
        const note = a.note?.slice(0, 500);
        return prisma.calibrationAnswer.upsert({
          where: { probeId: a.probeId },
          create: { probeId: a.probeId, response, choice, note },
          update: { response, choice, note },
        });
      }),
    );

    const reveal = session.probes.map(p => ({ id: p.id, year: p.year, age: p.age, theme: p.theme, rationale: p.rationale }));

    if (session.mode === 'rectify') {
      const scoringAnswers: CalibrationAnswerInput[] = accepted.map(a => {
        const probe = probeById.get(a.probeId)!;
        return {
          year: probe.year,
          theme: probe.theme as ProbeTheme,
          kind: probe.kind as ProbeKind,
          response: a.response,
          choice: a.choice,
        };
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
