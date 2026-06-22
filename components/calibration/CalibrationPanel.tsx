'use client';

import { useEffect, useState } from 'react';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { THEME_LABEL } from '@/lib/calibration/probes';
import type { AnswerResponse } from '@/lib/calibration/scoring';
import { ProbeQuestion, type ProbeView } from '@/components/calibration/ProbeQuestion';
import { RectifyResult, type Ranking } from '@/components/calibration/RectifyResult';

type Mode = 'rectify' | 'emphasis';
type Phase = 'idle' | 'answering' | 'revealed';

interface RevealProbe {
  id: string;
  rationale: string;
}

export function CalibrationPanel({
  chartRecordId,
  clientId,
  unknownTime,
  onAdopted,
}: {
  chartRecordId: string;
  clientId: string;
  unknownTime: boolean;
  onAdopted: (chartId: string, chart: ZiweiChart) => void;
}) {
  const [mode, setMode] = useState<Mode>('rectify');
  const [phase, setPhase] = useState<Phase>('idle');
  const [sessionId, setSessionId] = useState('');
  const [probes, setProbes] = useState<ProbeView[]>([]);
  const [answers, setAnswers] = useState<Record<string, { response: AnswerResponse; note?: string }>>({});
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [ranking, setRanking] = useState<Ranking[]>([]);
  const [confidence, setConfidence] = useState<'high' | 'mid' | 'low'>('low');
  const [insufficient, setInsufficient] = useState(false);
  const [confirmedThemes, setConfirmedThemes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // 切换命盘时复位
  useEffect(() => {
    setPhase('idle');
    setProbes([]);
    setAnswers({});
    setRationales({});
    setError('');
  }, [chartRecordId]);

  async function start(selected: Mode) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/calibration/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, chartRecordId, mode: selected }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '校准启动失败');
      setMode(selected);
      setProbes(data.probes);
      setAnswers({});
      setPhase('answering');
    } catch (e) {
      setError(e instanceof Error ? e.message : '校准启动失败');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const payload = Object.entries(answers).map(([probeId, a]) => ({ probeId, response: a.response, note: a.note }));
      const res = await fetch('/api/calibration/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, sessionId, answers: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '提交失败');
      const revealMap: Record<string, string> = {};
      (data.probes as RevealProbe[]).forEach(p => (revealMap[p.id] = p.rationale));
      setRationales(revealMap);
      if (data.mode === 'rectify') {
        setRanking(data.ranking ?? []);
        setConfidence(data.confidence ?? 'low');
        setInsufficient(Boolean(data.insufficient));
      } else {
        setConfirmedThemes(data.confirmedThemes ?? []);
      }
      setPhase('revealed');
    } catch (e) {
      setError(e instanceof Error ? e.message : '提交失败');
    } finally {
      setBusy(false);
    }
  }

  async function adopt(hour: number) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/calibration/adopt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, sessionId, hour }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '采用失败');
      onAdopted(data.chartId, data.chart as ZiweiChart);
      setPhase('idle');
    } catch (e) {
      setError(e instanceof Error ? e.message : '采用失败');
    } finally {
      setBusy(false);
    }
  }

  function setAnswer(probeId: string, response: AnswerResponse, note?: string) {
    setAnswers(prev => ({ ...prev, [probeId]: { response, note } }));
  }

  const answeredCount = Object.keys(answers).length;

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">命盘校准</h2>

      {phase === 'idle' && (
        <div className="mt-2 space-y-2">
          {unknownTime ? (
            <>
              <p className="text-sm text-muted">时辰不详。回答几个关于过往经历的问题，可帮助反推最可能的时辰。</p>
              <button
                onClick={() => void start('rectify')}
                disabled={busy || !chartRecordId}
                className="rounded-md bg-slateAction px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                开始时辰校准
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-muted">时辰已知。可选做「主题校准」：用过往真实事件为解读提供侧重（辅助，不改变命盘）。</p>
              <button
                onClick={() => void start('emphasis')}
                disabled={busy || !chartRecordId}
                className="rounded-md border border-[var(--line)] px-3 py-2 text-sm hover:border-gold disabled:opacity-60"
              >
                主题校准（辅助）
              </button>
            </>
          )}
        </div>
      )}

      {phase === 'answering' && (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-muted">请先回答（提交后才会显示盘面依据）。可跳过不确定的项。</p>
          {probes.map(p => (
            <ProbeQuestion
              key={p.id}
              probe={p}
              response={answers[p.id]?.response}
              note={answers[p.id]?.note}
              disabled={busy}
              onChange={(r, n) => setAnswer(p.id, r, n)}
            />
          ))}
          <button
            onClick={() => void submit()}
            disabled={busy || answeredCount < 1}
            className="rounded-md bg-slateAction px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            提交（已答 {answeredCount}/{probes.length}）
          </button>
        </div>
      )}

      {phase === 'revealed' && (
        <div className="mt-3 space-y-3">
          {mode === 'rectify' ? (
            <RectifyResult ranking={ranking} confidence={confidence} insufficient={insufficient} adopting={busy} onAdopt={adopt} />
          ) : (
            <div className="text-sm">
              {confirmedThemes.length ? (
                <p>
                  已确认侧重主题：
                  {confirmedThemes.map(t => THEME_LABEL[t as keyof typeof THEME_LABEL] ?? t).join('、')}
                  。下次解读会适当加重这些方面（仅辅助，不编造）。
                </p>
              ) : (
                <p className="text-muted">没有可确认的主题事件，解读维持中性。</p>
              )}
            </div>
          )}
          <details className="text-xs text-muted">
            <summary className="cursor-pointer">查看各题盘面依据</summary>
            <div className="mt-2 space-y-2">
              {probes.map(p => (
                <ProbeQuestion key={p.id} probe={p} response={answers[p.id]?.response} note={answers[p.id]?.note} rationale={rationales[p.id]} disabled onChange={() => {}} />
              ))}
            </div>
          </details>
          <button onClick={() => setPhase('idle')} className="text-xs text-muted underline">
            重新开始
          </button>
        </div>
      )}

      {error && <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
    </section>
  );
}
