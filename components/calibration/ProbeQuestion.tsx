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
    <div className="rounded-lg border border-line bg-[rgba(10,15,27,0.5)] p-3">
      <p className="text-sm leading-6 text-inkdim">{probe.question}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {OPTIONS.map(opt => (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value, note)}
            className={clsx(
              'rounded-md px-3 py-1 text-xs transition-colors',
              response === opt.value
                ? 'border border-goldbright/60 bg-[rgba(201,162,71,0.18)] text-goldbright'
                : 'border border-line text-muted hover:border-[var(--line-strong)] hover:text-ink',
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
          className="mt-2 !py-1.5 text-xs"
          value={note ?? ''}
          onChange={e => onChange(response, e.target.value)}
        />
      ) : null}
      {rationale && (
        <p className="mt-2 border-t border-line pt-2 text-xs leading-5 text-muted">
          <span className="text-gold">盘面依据 · </span>
          {rationale}
        </p>
      )}
    </div>
  );
}
