'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChartBoard } from '@/components/chart/ChartBoard';
import { InspectorPanel } from '@/components/inspector/InspectorPanel';
import { AiPanel } from '@/components/inspector/AiPanel';
import { CalibrationPanel } from '@/components/calibration/CalibrationPanel';
import { BirthProfileForm, type BirthFormValues } from '@/components/workbench/BirthProfileForm';
import { RecentCharts, type RecentChartRow } from '@/components/workbench/RecentCharts';
import { getClientId } from '@/lib/client-id';
import type { Palace, ZiweiChart } from '@/lib/ziwei/types';

export function ChartWorkspace({ initialChartId }: { initialChartId?: string }) {
  const [clientId, setClientId] = useState('');
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [chartId, setChartId] = useState(initialChartId ?? '');
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [records, setRecords] = useState<RecentChartRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refreshRecent = useCallback(async (id: string) => {
    const response = await fetch(`/api/charts/recent?clientId=${encodeURIComponent(id)}`);
    if (!response.ok) return;
    const data = (await response.json()) as { records: RecentChartRow[] };
    setRecords(data.records);
  }, []);

  const loadChart = useCallback(
    async (id: string, ownerClientId = clientId) => {
      if (!ownerClientId) return;
      setLoading(true);
      setError('');
      try {
        const response = await fetch(`/api/charts/${id}?clientId=${encodeURIComponent(ownerClientId)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? '命盘加载失败');
        setChart(data.record.chart as ZiweiChart);
        setChartId(data.record.id as string);
        setSelectedPalace(null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : '命盘加载失败');
      } finally {
        setLoading(false);
      }
    },
    [clientId],
  );

  useEffect(() => {
    const id = getClientId();
    setClientId(id);
    void refreshRecent(id);
    if (initialChartId) {
      void loadChart(initialChartId, id);
    }
  }, [initialChartId, loadChart, refreshRecent]);

  async function submitBirthProfile(values: BirthFormValues) {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/charts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId,
          name: values.name || undefined,
          year: values.year,
          month: values.month,
          day: values.day,
          hour: values.hour,
          unknownTime: values.unknownTime,
          gender: values.gender,
          city: values.city || undefined,
          longitude: values.longitude || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '起盘失败');
      setChart(data.chart as ZiweiChart);
      setChartId(data.chartId as string);
      setSelectedPalace(null);
      void refreshRecent(clientId);
      window.history.replaceState(null, '', `/charts/${data.chartId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '起盘失败');
    } finally {
      setLoading(false);
    }
  }

  const handleAdopted = useCallback(
    (adoptedChartId: string, adoptedChart: ZiweiChart) => {
      setChart(adoptedChart);
      setChartId(adoptedChartId);
      setSelectedPalace(null);
      void refreshRecent(clientId);
      window.history.replaceState(null, '', `/charts/${adoptedChartId}`);
    },
    [clientId, refreshRecent],
  );

  return (
    <main className="min-h-screen px-4 py-4 lg:px-6">
      <div className="mx-auto grid max-w-[1600px] gap-4 lg:grid-cols-[300px_minmax(720px,1fr)_340px]">
        <aside className="space-y-4">
          <BirthProfileForm loading={loading || !clientId} onSubmit={submitBirthProfile} />
          <RecentCharts records={records} onLoad={id => void loadChart(id)} />
        </aside>

        <section className="min-w-0">
          <div className="mb-3 flex min-h-10 items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold">紫微斗数工作台</h1>
              <p className="text-sm text-muted">{chartId ? `当前命盘 ${chartId}` : '输入出生资料开始起盘'}</p>
            </div>
            {loading && <span className="text-sm text-muted">处理中</span>}
          </div>
          {error && <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
          <div className="overflow-x-auto">
            {chart ? (
              <ChartBoard chart={chart} selectedBranch={selectedPalace?.branch ?? null} onSelectPalace={setSelectedPalace} />
            ) : (
              <div className="flex min-h-[520px] items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--panel)] text-sm text-muted">
                暂无命盘
              </div>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <InspectorPanel palace={selectedPalace} />
          {chart && chartId && (
            <CalibrationPanel
              chartRecordId={chartId}
              clientId={clientId}
              unknownTime={chart.unknownTime}
              onAdopted={handleAdopted}
            />
          )}
          <AiPanel chartRecordId={chartId} clientId={clientId} />
        </aside>
      </div>
    </main>
  );
}
