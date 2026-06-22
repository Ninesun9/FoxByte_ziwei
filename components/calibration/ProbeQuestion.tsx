'use client';

import clsx from 'clsx';
import type { AnswerResponse } from '@/lib/calibration/scoring';

export interface ProbeView {
  id: string;
  year: number;
  age: number;
  theme: string;
  question: string;
}

const OPTIONS: { value: AnswerResponse; label: string }[] = [
  { value: 'hit', label: '是' },
  { value: 'partial', label: '部分' },
  { value: 'miss', label: '否' },
  { value: 'unknown', label: '记不清' },
];

export function ProbeQuestion({
  probe,
  response,
  note,
  rationale,
  disabled,
  onChange,
}: {
  probe: ProbeView;
  response?: AnswerResponse;
  note?: string;
  rationale?: string; // 仅在揭示阶段传入
  disabled?: boolean;
  onChange: (response: AnswerResponse, note?: string) => void;
}) {
  return (
    <div className="rounded-md border border-[var(--line)] bg-white p-3">
      <p className="text-sm">{probe.question}</p>
      <div className="mt-2 flex flex-wrap gap-1">
        {OPTIONS.map(opt => (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value, note)}
            className={clsx(
              'rounded px-2.5 py-1 text-xs',
              response === opt.value ? 'bg-slateAction text-white' : 'border border-[var(--line)] bg-white hover:border-gold',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {response === 'hit' || response === 'partial' ? (
        <input
          aria-label="补充说明"
          placeholder="可选：简述发生了什么"
          disabled={disabled}
          className="mt-2 w-full rounded border border-[var(--line)] px-2 py-1 text-xs"
          value={note ?? ''}
          onChange={e => onChange(response, e.target.value)}
        />
      ) : null}
      {rationale && <p className="mt-2 text-xs text-muted">盘面依据：{rationale}</p>}
    </div>
  );
}
