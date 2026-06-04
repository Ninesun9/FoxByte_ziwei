import type { Palace } from '@/lib/ziwei/types';

export function InspectorPanel({ palace }: { palace: Palace | null }) {
  if (!palace) {
    return (
      <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
        <h2 className="text-sm font-semibold">详情</h2>
        <p className="mt-2 text-sm text-muted">选择一个宫位查看星曜和借宫信息。</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">{palace.name}</h2>
      <div className="mt-3 space-y-2 text-sm">
        <div>地支序号：{palace.branch}</div>
        <div>宫干序号：{palace.stem}</div>
        <div>大限：{palace.daXianAge ? `${palace.daXianAge[0]}-${palace.daXianAge[1]}` : '无'}</div>
        {palace.isEmpty && (
          <div>
            空宫借对宫：{palace.borrowedFromName} {palace.borrowedStars?.join('、')}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {palace.stars.map(star => (
          <span key={`${star.name}-${star.type}`} className="rounded bg-white px-2 py-1 text-xs">
            {star.name}
            {star.siHua ? `化${star.siHua}` : ''}
          </span>
        ))}
      </div>
    </section>
  );
}
