'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChartBoard } from '@/components/chart/ChartBoard';
import { FortuneChart } from '@/components/chart/FortuneChart';
import { KeyNodes } from '@/components/chart/KeyNodes';
import { PeriodAnalysisPanel } from '@/components/chart/PeriodAnalysisPanel';
import { InspectorPanel } from '@/components/inspector/InspectorPanel';
import { AiPanel } from '@/components/inspector/AiPanel';
import { EventCalibration } from '@/components/calibration/EventCalibration';
import { BirthProfileForm, type BirthFormValues } from '@/components/workbench/BirthProfileForm';
import { RecentCharts, type RecentChartRow } from '@/components/workbench/RecentCharts';
import { getClientId } from '@/lib/client-id';
import { buildFortuneSeries } from '@/lib/charts/fortune';
import { buildKeyNodes } from '@/lib/charts/keynodes';
import { analyzePeriod, type PeriodSelection } from '@/lib/charts/period-analysis';
import type { Palace, ZiweiChart } from '@/lib/ziwei/types';

export function ChartWorkspace({ initialChartId }: { initialChartId?: string }) {
  const [clientId, setClientId] = useState('');
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [chartId, setChartId] = useState(initialChartId ?? '');
  const [selectedPalace, setSelectedPalace] = useState<Palace | null>(null);
  const [period, setPeriod] = useState<PeriodSelection | null>(null);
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
      setPeriod(null);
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
          province: values.province || undefined,
          city: values.city || undefined,
          longitude: values.longitude || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? '起盘失败');
      setChart(data.chart as ZiweiChart);
      setChartId(data.chartId as string);
      setSelectedPalace(null);
      setPeriod(null);
      void refreshRecent(clientId);
      window.history.replaceState(null, '', `/charts/${data.chartId}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '起盘失败');
    } finally {
      setLoading(false);
    }
  }

  const selectBranch = useCallback(
    (branch: number) => {
      const palace = chart?.palaces.find(p => p.branch === branch);
      if (palace) setSelectedPalace(palace);
    },
    [chart],
  );

  const handleAdopted = useCallback(
    (adoptedChartId: string, adoptedChart: ZiweiChart) => {
      setChart(adoptedChart);
      setChartId(adoptedChartId);
      setSelectedPalace(null);
      setPeriod(null);
      void refreshRecent(clientId);
      window.history.replaceState(null, '', `/charts/${adoptedChartId}`);
    },
    [clientId, refreshRecent],
  );

  const fortune = chart ? buildFortuneSeries(chart) : null;
  const keyNodes = chart ? buildKeyNodes(chart) : [];
  // 默认解析当前大限；用户点击后随选中期变化
  const effectivePeriod: PeriodSelection | null =
    period ?? (fortune && fortune.currentDaXianIndex >= 0 ? { kind: 'daxian', index: fortune.currentDaXianIndex } : null);
  const periodAnalysis = chart && fortune && effectivePeriod ? analyzePeriod(chart, fortune, effectivePeriod) : null;

  return (
    <main className="min-h-screen px-4 py-6 lg:px-8">
      <header className="mx-auto mb-6 flex max-w-[1640px] flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
        <div className="flex items-center gap-4">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-[var(--line-strong)] bg-[rgba(52,228,207,0.08)] text-accent shadow-glow">
            <span className="font-display text-lg font-bold">紫</span>
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-[0.18em] text-ink">
              紫微斗数<span className="ml-2 text-accent">/ ZIWEI</span>
            </h1>
            <p className="font-display text-[0.66rem] tracking-[0.3em] text-muted">星盘推演工作台 · 倪海厦《天纪》体系</p>
          </div>
        </div>
        <div className="flex items-center gap-2 font-display text-[0.66rem] tracking-widest text-muted">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-up" />
          {chartId ? <>SESSION <span className="text-accent">{chartId.slice(-6).toUpperCase()}</span></> : 'STANDBY'}
        </div>
      </header>

      <div className="mx-auto grid max-w-[1640px] items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <BirthProfileForm loading={loading || !clientId} onSubmit={submitBirthProfile} />
          <RecentCharts records={records} onLoad={id => void loadChart(id)} />
        </aside>

        <section className="min-w-0 space-y-5">
          {error && (
            <div className="rounded-lg border border-[rgba(255,93,114,0.4)] bg-[rgba(255,93,114,0.1)] px-3 py-2 text-sm text-down">{error}</div>
          )}

          {chart && fortune ? (
            <>
              {/* 盘面 + 宫位详情 */}
              <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="overflow-x-auto pb-1">
                  <ChartBoard chart={chart} selectedBranch={selectedPalace?.branch ?? null} onSelectPalace={setSelectedPalace} />
                </div>
                <InspectorPanel palace={selectedPalace} />
              </div>

              {/* 运势 K 线 — 头牌图表 */}
              <FortuneChart
                series={fortune}
                selectedBranch={selectedPalace?.branch ?? null}
                selectedPeriod={effectivePeriod}
                onSelectBranch={selectBranch}
                onSelectPeriod={setPeriod}
              />

              {/* 运程解析（点击大运/流年）*/}
              <PeriodAnalysisPanel analysis={periodAnalysis} />

              {/* 应期验证（AI 校准）— 主校准入口 */}
              {chartId && <EventCalibration chartRecordId={chartId} clientId={clientId} onAdopted={handleAdopted} />}

              {/* 未来关键节点 */}
              <KeyNodes nodes={keyNodes} unknownTime={chart.unknownTime} />

              {/* AI 解读 */}
              <AiPanel chartRecordId={chartId} clientId={clientId} />
            </>
          ) : (
            <div className="panel flex min-h-[560px] flex-col items-center justify-center gap-4 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-xl border border-[var(--line-strong)] bg-[rgba(52,228,207,0.06)] font-display text-2xl text-accent">
                紫
              </span>
              <p className="text-sm text-muted">暂无命盘</p>
              <p className="font-display text-[0.66rem] tracking-[0.3em] text-muted">输入出生资料 · 起盘推演</p>
              {loading && (
                <span className="flex items-center gap-2 text-sm text-accent">
                  <span className="h-1.5 w-1.5 animate-ping rounded-full bg-accent" /> 推演中
                </span>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
