'use client';

import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { IconSpark } from '@/components/ui/icons';
import { RectifyResult, type Ranking } from '@/components/calibration/RectifyResult';
import type { ZiweiChart } from '@/lib/ziwei/types';

interface EventQuestion {
  id: string;
  title: string;
  discriminative: boolean;
  confidence: number;
  text: string;
  reasoning: string;
}

type Phase = 'idle' | 'answering' | 'verdict';
type Tag = '对' | '错' | '部分' | '不确定';
const TAGS: Tag[] = ['对', '错', '部分', '不确定'];

export function EventCalibration({
  chartRecordId,
  clientId,
  onAdopted,
}: {
  chartRecordId: string;
  clientId: string;
  onAdopted: (chartId: string, chart: ZiweiChart) => void;
}) {
  const [models, setModels] = useState<{ id: string; label: string }[]>([]);
  const [model, setModel] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [sessionId, setSessionId] = useState('');
  const [intro, setIntro] = useState('');
  const [questions, setQuestions] = useState<EventQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, { answer?: string; tag?: Tag }>>({});
  const [verdict, setVerdict] = useState('');
  const [ranking, setRanking] = useState<Ranking[]>([]);
  const [confidence, setConfidence] = useState<'high' | 'mid' | 'low'>('low');
  const [insufficient, setInsufficient] = useState(false);
  const [busy, setBusy] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void fetch('/api/ai/models')
      .then(r => r.json())
      .then((d: { models?: { id: string; label: string }[] }) => {
        setModels(d.models ?? []);
        setModel(prev => prev || d.models?.[0]?.id || '');
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setPhase('idle');
    setQuestions([]);
    setAnswers({});
    setVerdict('');
    setError('');
  }, [chartRecordId]);

  async function start() {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/calibration/ai-start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, chartRecordId, model }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '生成失败');
      setSessionId(data.sessionId);
      setIntro(data.intro ?? '');
      setQuestions(data.questions ?? []);
      setAnswers({});
      setVerdict('');
      setPhase('answering');
    } catch (e) {
      setError(e instanceof Error ? e.message : '生成失败');
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const payload = Object.entries(answers)
        .filter(([, a]) => a.answer?.trim() || a.tag)
        .map(([probeId, a]) => ({ probeId, answer: a.answer, tag: a.tag }));
      if (payload.length === 0) throw new Error('请先回答至少一题');
      const res = await fetch('/api/calibration/ai-verdict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, sessionId, model, answers: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? '判断失败');
      setVerdict(data.verdict ?? '');
      setRanking(data.ranking ?? []);
      setConfidence(data.confidence ?? 'low');
      setInsufficient(Boolean(data.insufficient));
      setPhase('verdict');
    } catch (e) {
      setError(e instanceof Error ? e.message : '判断失败');
    } finally {
      setBusy(false);
    }
  }

  async function adopt(hour: number) {
    setAdopting(true);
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
      setAdopting(false);
    }
  }

  function setAns(id: string, next: { answer?: string; tag?: Tag }) {
    setAnswers(prev => ({ ...prev, [id]: { ...prev[id], ...next } }));
  }

  const grouped = questions.reduce<Record<string, EventQuestion[]>>((acc, q) => {
    (acc[q.title] ??= []).push(q);
    return acc;
  }, {});
  const answeredCount = Object.values(answers).filter(a => a.answer?.trim() || a.tag).length;

  return (
    <section className="panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="panel-head"><IconSpark />应期验证 · AI 校准</h2>
        {models.length > 1 && phase === 'idle' && (
          <select aria-label="校准模型" className="!py-1 text-xs" value={model} onChange={e => setModel(e.target.value)}>
            {models.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        )}
      </div>

      {phase === 'idle' && (
        <div className="mt-3 space-y-2.5">
          <p className="text-sm leading-6 text-muted">
            用「应期验证法」按八字/紫微生成一份**分领域、带依据与置信**的事件问卷：用你已发生的关键事件来校准出生时间、判断时辰是否准确。
          </p>
          {models.length === 0 ? (
            <p className="text-xs text-vermillion">未配置 AI 模型，无法使用应期验证。</p>
          ) : (
            <button onClick={() => void start()} disabled={busy || !chartRecordId} className="btn btn-primary w-full">
              {busy ? '生成问卷中…' : '生成验证问卷'}
            </button>
          )}
        </div>
      )}

      {phase !== 'idle' && intro && (
        <p className="mt-3 rounded-lg border border-line bg-[rgba(52,228,207,0.06)] px-3 py-2 text-xs leading-5 text-inkdim">{intro}</p>
      )}

      {phase === 'answering' && (
        <div className="mt-3 space-y-3">
          <p className="text-xs text-muted">「判别」题用于定时辰，请尽量回忆具体；「侧写」题帮助刻画，可简答。可跳过不确定的。</p>
          <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
            {Object.entries(grouped).map(([title, qs]) => (
              <div key={title} className="space-y-2">
                <h3 className="text-xs font-semibold tracking-wide text-gold">{title}</h3>
                {qs.map(q => (
                  <div key={q.id} className="rounded-lg border border-line bg-[rgba(10,15,27,0.5)] p-2.5">
                    <p className="text-sm leading-6 text-inkdim">
                      {q.discriminative && <span className="mr-1 rounded bg-[rgba(52,228,207,0.15)] px-1 text-[0.6rem] text-accent">判别</span>}
                      {q.text}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {TAGS.map(t => (
                        <button
                          key={t}
                          type="button"
                          disabled={busy}
                          onClick={() => setAns(q.id, { tag: t })}
                          className={clsx(
                            'rounded-md border px-2.5 py-0.5 text-xs transition-colors',
                            answers[q.id]?.tag === t
                              ? 'border-goldbright/60 bg-[rgba(201,162,71,0.18)] text-goldbright'
                              : 'border-line text-muted hover:border-[var(--line-strong)] hover:text-ink',
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <input
                      aria-label="事件补充"
                      placeholder="可选：具体发生了什么、哪一年"
                      disabled={busy}
                      className="mt-1.5 !py-1.5 text-xs"
                      value={answers[q.id]?.answer ?? ''}
                      onChange={e => setAns(q.id, { answer: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <button onClick={() => void submit()} disabled={busy || answeredCount < 1} className="btn btn-primary w-full">
            {busy ? 'AI 判断中…' : `提交校准（已答 ${answeredCount}/${questions.length}）`}
          </button>
        </div>
      )}

      {phase === 'verdict' && (
        <div className="mt-3 space-y-3">
          {(ranking.length > 0 || insufficient) && (
            <div className="rounded-lg border border-line bg-[rgba(10,15,27,0.4)] p-3">
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-gold">时辰似然（据你的回答机械推算）</h3>
              <RectifyResult ranking={ranking} confidence={confidence} insufficient={insufficient} adopting={adopting} onAdopt={adopt} />
            </div>
          )}
          <div className="rounded-lg border border-line bg-[rgba(10,15,27,0.5)] p-3 text-sm leading-6 text-inkdim whitespace-pre-wrap">{verdict}</div>
          <p className="text-[0.7rem] leading-5 text-muted">应期验证为盘面推演，非命运预测；通常 2~3 轮事件验证后时辰判断更可靠。</p>
          <button onClick={() => setPhase('idle')} className="text-xs text-muted underline-offset-4 transition-colors hover:text-gold hover:underline">再来一轮</button>
        </div>
      )}

      {error && <div className="mt-3 rounded-lg border border-[rgba(207,83,64,0.4)] bg-[rgba(207,83,64,0.1)] px-3 py-2 text-sm text-vermillion">{error}</div>}
    </section>
  );
}
