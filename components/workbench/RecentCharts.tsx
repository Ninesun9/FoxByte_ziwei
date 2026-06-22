import { IconArchive } from '@/components/ui/icons';

export interface RecentChartRow {
  id: string;
  name: string | null;
  gender: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  city: string | null;
}

export function RecentCharts({ records, onLoad }: { records: RecentChartRow[]; onLoad: (id: string) => void }) {
  return (
    <section className="panel">
      <h2 className="panel-head"><IconArchive />命盘档案</h2>
      <div className="mt-3 space-y-1.5">
        {records.length === 0 && <p className="text-sm text-muted">暂无记录</p>}
        {records.map(record => (
          <button
            key={record.id}
            className="group block w-full rounded-lg border border-transparent bg-[rgba(10,15,27,0.5)] px-3 py-2 text-left transition-colors hover:border-line hover:bg-[rgba(201,162,71,0.06)]"
            onClick={() => onLoad(record.id)}
          >
            <div className="flex items-center gap-2 text-sm text-ink">
              <span className="text-gold transition-transform group-hover:translate-x-0.5">☲</span>
              {record.name || '未命名'}
              <span className="text-xs text-muted">{record.gender === 'male' ? '男' : '女'}</span>
            </div>
            <div className="mt-0.5 pl-5 font-latin text-xs text-muted">
              {record.year}.{record.month}.{record.day} · {record.city || '未填城市'}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
