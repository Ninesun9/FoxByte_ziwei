import { ChartWorkspace } from '@/components/workbench/ChartWorkspace';

export default async function ChartPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChartWorkspace initialChartId={id} />;
}
