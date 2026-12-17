"use client";

import { Line, LineChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useLessMotion } from "@/components/layouts/low-power";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export interface CumulativeLinesProps {
  chartData: Array<{ year: number } & Record<string, number>>;
  config: ChartConfig;
}

export default function CumulativeLines({
  chartData,
  config,
}: CumulativeLinesProps) {
  const categories = Object.keys(config);
  const lessMotion = useLessMotion();

  return (
    <ChartContainer config={config} className="max-h-96 w-full">
      <LineChart
        accessibilityLayer
        data={chartData}
        margin={{ left: -20, right: 12 }}
      >
        <CartesianGrid vertical={false} stroke="var(--line)" />
        <XAxis
          dataKey="year"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <YAxis tickLine={false} axisLine={false} tickMargin={8} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        {categories.map((category) => (
          <Line
            key={category}
            type="linear"
            dataKey={category}
            stroke={config[category as keyof typeof config]?.color || "gray"}
            strokeWidth={2}
            dot={false}
            isAnimationActive={!lessMotion}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
}
