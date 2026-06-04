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
    <section className="rounded-lg border border-[var(--line)] bg-[var(--panel)] p-4">
      <h2 className="text-sm font-semibold">最近命盘</h2>
      <div className="mt-3 space-y-2">
        {records.length === 0 && <p className="text-sm text-muted">暂无记录</p>}
        {records.map(record => (
          <button key={record.id} className="block w-full rounded-md bg-white px-3 py-2 text-left text-sm hover:bg-amber-50" onClick={() => onLoad(record.id)}>
            <div className="font-medium">
              {record.name || '未命名'} · {record.gender === 'male' ? '男' : '女'}
            </div>
            <div className="text-xs text-muted">
              {record.year}-{record.month}-{record.day} · {record.city || '未填城市'}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
