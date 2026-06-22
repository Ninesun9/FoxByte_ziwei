'use client';

import { useEffect, useState } from 'react';
import type { ZiweiChart } from '@/lib/ziwei/types';
import { THEME_LABEL } from '@/lib/calibration/probes';
import type { AnswerResponse } from '@/lib/calibration/scoring';
import { ProbeQuestion, type ProbeView } from '@/components/calibration/ProbeQuestion';
import { RectifyResult, type Ranking } from '@/components/calibration/RectifyResult';
import { IconTarget } from '@/components/ui/icons';

type Mode = 'rectify' | 'emphasis';
type Phase = 'idle' | 'answering' | 'revealed';

const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const CONF_LABEL: Record<string, string> = { high: '高', mid: '中', low: '低' };

interface RevealProbe {
  id: string;
  rationale: string;
}

/** 该命盘上一次有效校准的精简回显（来自 /api/calibration/[chartRecordId]）。 */
type HistoryView =
  | { kind: 'emphasis'; themes: string[]; at: string }
  | { kind: 'rectify'; confidence: 'high' | 'mid' | 'low'; topHour: number; topPct: number; adopted: boolean; at: string };

interface HistorySession {
  mode: Mode;
  status: string;
  createdAt: string;
  resultJson: unknown;
}

/** 取最近一条「有结论」的会话做回显（sessions 已按 createdAt 倒序）。 */
function summarizeHistory(sessions: HistorySession[]): HistoryView | null {
  for (const s of sessions) {
    const r = s.resultJson as
      | { confirmedThemes?: string[]; ranking?: { hour: number; likelihood: number }[]; confidence?: 'high' | 'mid' | 'low'; insufficient?: boolean }
      | null;
    if (s.mode === 'emphasis' && Array.isArray(r?.confirmedThemes) && r.confirmedThemes.length) {
      return { kind: 'emphasis', themes: r.confirmedThemes, at: s.createdAt };
    }
    if (s.mode === 'rectify' && Array.isArray(r?.ranking) && r.ranking.length && !r.insufficient) {
      const top = r.ranking[0];
      return {
        kind: 'rectify',
        confidence: r.confidence ?? 'low',
        topHour: top.hour,
        topPct: Math.round(top.likelihood * 100),
        adopted: s.status === 'adopted',
        at: s.createdAt,
      };
    }
  }
  return null;
}

function HistorySummary({ view }: { view: HistoryView }) {
  const date = new Date(view.at).toLocaleDateString('zh-CN');
  return (
    <div className="rounded-lg border border-line bg-[rgba(201,162,71,0.06)] px-3 py-2 text-xs leading-5 text-muted">
      <span className="text-gold">上次校准</span>
      <span className="ml-1 font-latin text-[11px] opacity-70">{date}</span>
      {view.kind === 'emphasis' ? (
        <p className="mt-1 text-inkdim">
          主题校准已确认侧重：<span className="text-gold">{view.themes.map(t => THEME_LABEL[t as keyof typeof THEME_LABEL] ?? t).join('、')}</span>
        </p>
      ) : (
        <p className="mt-1 text-inkdim">
          时辰反推：最可能 <span className="text-gold">{SHICHEN[view.topHour]}时</span>（{view.topPct}%，置信{CONF_LABEL[view.confidence]}）
          {view.adopted && <span className="ml-1 text-jade">· 已采用</span>}
        </p>
      )}
    </div>
  );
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
  const [history, setHistory] = useState<HistoryView | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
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

  // 切换命盘时回显该盘上一次校准结论（无则不显示）
  useEffect(() => {
    setHistory(null);
    if (!chartRecordId || !clientId) return;
    let cancelled = false;
    void fetch(`/api/calibration/${encodeURIComponent(chartRecordId)}?clientId=${encodeURIComponent(clientId)}`)
      .then(r => (r.ok ? r.json() : { sessions: [] }))
      .then((data: { sessions?: HistorySession[] }) => {
        if (!cancelled) setHistory(summarizeHistory(data.sessions ?? []));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chartRecordId, clientId, historyTick]);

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
      setHistoryTick(t => t + 1); // 让「重新开始」回到 idle 时能看到本次结论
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
    <section className="panel">
      <h2 className="panel-head"><IconTarget />命盘校准</h2>

      {phase === 'idle' && (
        <div className="mt-3 space-y-2.5">
          {history && <HistorySummary view={history} />}
          {unknownTime ? (
            <>
              <p className="text-sm leading-6 text-muted">时辰不详。回答几个关于过往经历的问题，可帮助反推最可能的时辰。</p>
              <button onClick={() => void start('rectify')} disabled={busy || !chartRecordId} className="btn btn-primary w-full">
                开始时辰校准
              </button>
            </>
          ) : (
            <>
              <p className="text-sm leading-6 text-muted">时辰已知。可选做「主题校准」：用过往真实事件为解读提供侧重（辅助，不改变命盘）。</p>
              <button onClick={() => void start('emphasis')} disabled={busy || !chartRecordId} className="btn btn-ghost w-full">
                主题校准（辅助）
              </button>
            </>
          )}
        </div>
      )}

      {phase === 'answering' && (
        <div className="mt-3 space-y-2">
          <p className="text-xs leading-5 text-muted">先答后揭：提交后才会显示盘面依据。可跳过不确定的项。</p>
          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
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
          </div>
          <button onClick={() => void submit()} disabled={busy || answeredCount < 1} className="btn btn-primary w-full">
            提交（已答 {answeredCount}/{probes.length}）
          </button>
        </div>
      )}

      {phase === 'revealed' && (
        <div className="mt-3 space-y-3">
          {mode === 'rectify' ? (
            <RectifyResult ranking={ranking} confidence={confidence} insufficient={insufficient} adopting={busy} onAdopt={adopt} />
          ) : (
            <div className="text-sm leading-6">
              {confirmedThemes.length ? (
                <p className="rounded-lg border border-line bg-[rgba(201,162,71,0.07)] px-3 py-2 text-ink">
                  已确认侧重主题：
                  <span className="text-gold">{confirmedThemes.map(t => THEME_LABEL[t as keyof typeof THEME_LABEL] ?? t).join('、')}</span>
                  。下次解读会适当加重这些方面（仅辅助，不编造）。
                </p>
              ) : (
                <p className="text-muted">没有可确认的主题事件，解读维持中性。</p>
              )}
            </div>
          )}
          <details className="text-xs text-muted">
            <summary className="cursor-pointer transition-colors hover:text-gold">查看各题盘面依据</summary>
            <div className="mt-2 space-y-2">
              {probes.map(p => (
                <ProbeQuestion key={p.id} probe={p} response={answers[p.id]?.response} note={answers[p.id]?.note} rationale={rationales[p.id]} disabled onChange={() => {}} />
              ))}
            </div>
          </details>
          <button onClick={() => setPhase('idle')} className="text-xs text-muted underline-offset-4 transition-colors hover:text-gold hover:underline">
            重新开始
          </button>
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-lg border border-[rgba(207,83,64,0.4)] bg-[rgba(207,83,64,0.1)] px-3 py-2 text-sm text-vermillion">{error}</div>
      )}
    </section>
  );
}
