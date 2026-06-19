'use client';

import { useEffect, useRef, useState } from 'react';

interface ModelOption {
  id: string;
  label: string;
}

export function AiPanel({ chartRecordId, clientId }: { chartRecordId: string; clientId: string }) {
  const [models, setModels] = useState<ModelOption[]>([]);
  const [model, setModel] = useState('');
  const [topic, setTopic] = useState('');
  const [output, setOutput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    void fetch('/api/ai/models')
      .then(r => r.json())
      .then((data: { models: ModelOption[] }) => {
        setModels(data.models ?? []);
        setModel(current => current || data.models?.[0]?.id || '');
      })
      .catch(() => setModels([]));
  }, []);

  // 切换命盘时回显该盘最近一次解读（无则清空）
  useEffect(() => {
    setOutput('');
    setError('');
    if (!chartRecordId || !clientId) return;
    let cancelled = false;
    void fetch(`/api/ai/sessions?chartRecordId=${encodeURIComponent(chartRecordId)}&clientId=${encodeURIComponent(clientId)}`)
      .then(r => (r.ok ? r.json() : { sessions: [] }))
      .then((data: { sessions: { messages: { role: string; content: string }[] }[] }) => {
        if (cancelled) return;
        const lastAssistant = data.sessions?.[0]?.messages?.filter(m => m.role === 'assistant').at(-1);
        if (lastAssistant) setOutput(lastAssistant.content);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chartRecordId, clientId]);

  async function interpret() {
    if (!chartRecordId || !model || streaming) return;
    setStreaming(true);
    setError('');
    setOutput('');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch('/api/ai/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, chartRecordId, model, topic: topic || undefined }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({ error: '解读失败' }));
        throw new Error(data.error ?? '解读失败');
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        setOutput(prev => prev + decoder.decode(value, { stream: true }));
      }
    } catch (caught) {
      if ((caught as Error).name !== 'AbortError') {
        setError(caught instanceof Error ? caught.message : '解读失败');
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  const noModels = models.length === 0;

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">AI 解读</h2>

      {noModels ? (
        <p className="mt-2 text-sm text-muted">未配置 AI 模型（请在服务端设置对应 API Key）。</p>
      ) : (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="模型"
              className="rounded-md border border-[var(--line)] px-2 py-2 text-sm"
              value={model}
              onChange={e => setModel(e.target.value)}
              disabled={streaming}
            >
              {models.map(m => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            {streaming ? (
              <button onClick={stop} className="rounded-md border border-[var(--line)] px-3 py-2 text-sm">
                停止
              </button>
            ) : (
              <button
                onClick={() => void interpret()}
                disabled={!chartRecordId}
                className="rounded-md bg-slateAction px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                生成解读
              </button>
            )}
          </div>
          <input
            aria-label="关注问题"
            placeholder="可选：想重点了解的方面（如事业、姻缘）"
            className="w-full rounded-md border border-[var(--line)] px-3 py-2 text-sm"
            value={topic}
            onChange={e => setTopic(e.target.value)}
            disabled={streaming}
          />
        </div>
      )}

      {error && <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {(output || streaming) && (
        <div className="mt-3 max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-md border border-[var(--line)] bg-white px-3 py-2 text-sm leading-relaxed">
          {output}
          {streaming && <span className="animate-pulse">▌</span>}
        </div>
      )}

      {!chartRecordId && !noModels && <p className="mt-2 text-xs text-muted">生成命盘后即可解读。</p>}
    </section>
  );
}
