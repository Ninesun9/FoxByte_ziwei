import clsx from 'clsx';
import type { Palace } from '@/lib/ziwei/types';

const BRANCH_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export function PalaceTile({
  palace,
  selected,
  onSelect,
}: {
  palace: Palace;
  selected: boolean;
  onSelect: () => void;
}) {
  const majorStars = palace.stars.filter(star => star.type === 'major');
  const isMing = palace.isMingGong;

  return (
    <button
      onClick={onSelect}
      className={clsx(
        'group relative flex min-h-[112px] w-full flex-col rounded-lg border p-2.5 text-left transition-all duration-200',
        selected
          ? 'border-[var(--line-strong)] bg-[rgba(52,228,207,0.09)] shadow-glow'
          : 'border-line bg-[rgba(7,10,20,0.55)] hover:border-[var(--line-strong)] hover:bg-[rgba(52,228,207,0.05)]',
      )}
    >
      <div className="flex items-start justify-between">
        <span className={clsx('text-sm tracking-wide', isMing ? 'font-bold text-accent' : 'text-ink')}>
          {palace.name}
        </span>
        <span className="flex items-center gap-1">
          {palace.isCurrentDaXian && (
            <span className="rounded-sm bg-[rgba(245,185,66,0.15)] px-1 text-[0.62rem] font-medium text-amber">大限</span>
          )}
          <span className="tnum text-xs text-muted">{BRANCH_NAMES[palace.branch]}</span>
        </span>
      </div>

      <div className="mt-2 flex flex-1 flex-wrap content-start gap-1">
        {majorStars.map(star => (
          <span
            key={star.name}
            className={clsx('chip', star.siHua && 'chip-sihua', star.brightness === 'bright' && !star.siHua && 'border-[var(--line-strong)]')}
          >
            {star.name}
            {star.siHua ? <span className="ml-0.5 font-bold">化{star.siHua}</span> : ''}
          </span>
        ))}
        {majorStars.length === 0 && palace.isEmpty && (
          <span className="text-[0.7rem] text-muted">空宫 · 借对宫</span>
        )}
      </div>

      {isMing && (
        <span className="pointer-events-none absolute inset-x-0 -bottom-px mx-auto h-px w-1/2 bg-gradient-to-r from-transparent via-accent to-transparent" />
      )}
    </button>
  );
}
