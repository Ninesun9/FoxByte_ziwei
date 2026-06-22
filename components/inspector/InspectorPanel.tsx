import clsx from 'clsx';
import type { Palace } from '@/lib/ziwei/types';
import { IconGrid } from '@/components/ui/icons';

const BRANCH_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

export function InspectorPanel({ palace }: { palace: Palace | null }) {
  if (!palace) {
    return (
      <section className="panel">
        <h2 className="panel-head"><IconGrid />详情</h2>
        <p className="mt-3 text-sm text-muted">点选命盘任一宫位，查看星曜、四化与借宫信息。</p>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2 className="panel-head"><IconGrid />{palace.name}</h2>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <Field label="地支序号" value={`${palace.branch} · ${BRANCH_NAMES[palace.branch]}`} />
        <Field label="宫干序号" value={String(palace.stem)} />
        <Field label="大限" value={palace.daXianAge ? `${palace.daXianAge[0]}–${palace.daXianAge[1]} 岁` : '无'} />
        {palace.isEmpty && <Field label="借对宫" value={`${palace.borrowedFromName ?? ''} ${palace.borrowedStars?.join('、') ?? ''}`} />}
      </dl>

      <div className="my-4 hairline" />

      <div className="flex flex-wrap gap-1.5">
        {palace.stars.map(star => (
          <span
            key={`${star.name}-${star.type}`}
            className={clsx('chip', star.siHua && 'chip-sihua', star.type !== 'major' && 'opacity-75')}
          >
            {star.name}
            {star.siHua ? <span className="ml-0.5 font-bold">化{star.siHua}</span> : ''}
          </span>
        ))}
      </div>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-[rgba(10,15,27,0.5)] px-2.5 py-1.5">
      <div className="text-[0.65rem] tracking-wider text-muted">{label}</div>
      <div className="mt-0.5 text-ink">{value}</div>
    </div>
  );
}
