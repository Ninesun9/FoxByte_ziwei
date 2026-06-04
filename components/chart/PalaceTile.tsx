import clsx from 'clsx';
import type { Palace } from '@/lib/ziwei/types';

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
  return (
    <button
      className={clsx(
        'min-h-28 w-full rounded-md border p-2 text-left transition',
        selected ? 'border-gold bg-amber-50' : 'border-[var(--line)] bg-white hover:border-gold',
      )}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{palace.name}</span>
        {palace.isCurrentDaXian && <span className="text-gold">大限</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {majorStars.map(star => (
          <span key={star.name} className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-medium text-ink">
            {star.name}
            {star.siHua ? `化${star.siHua}` : ''}
          </span>
        ))}
      </div>
      {palace.isEmpty && <div className="mt-2 text-xs text-muted">借对宫</div>}
    </button>
  );
}
