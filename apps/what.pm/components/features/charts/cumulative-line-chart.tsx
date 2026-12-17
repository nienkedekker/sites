"use client";

import dynamic from "next/dynamic";
import Panel from "@nienke/ui/panel";
import type { ChartConfig } from "@/components/ui/chart";

// recharts is most of what the stats page downloads. It draws nothing on the
// server anyway, so it loads after the page rather than before it, in a box
// of the size the chart will have
const CumulativeLines = dynamic(
  () => import("@/components/features/charts/cumulative-lines"),
  {
    ssr: false,
    loading: () => <div className="aspect-video max-h-96 w-full" />,
  },
);

interface CumulativeLineChartProps {
  chartData: Array<{ year: number } & Record<string, number>>;
  config: ChartConfig;
}

export function CumulativeLineChart({
  chartData,
  config,
}: CumulativeLineChartProps) {
  return (
    <Panel id="cumulative-heading" title="Total logged over time">
      <CumulativeLines chartData={chartData} config={config} />
      <p className="mt-5 border-t border-line pt-5 text-sm text-ink-soft">
        Tracking cumulative logs of books, movies, and shows over the years.
      </p>
    </Panel>
  );
}
