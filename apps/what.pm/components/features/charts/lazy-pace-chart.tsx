"use client";

import dynamic from "next/dynamic";

// Loads recharts after the page, in a box of the chart's size
export const LazyPaceChart = dynamic(
  () =>
    import("@/components/features/charts/pace-chart").then((m) => m.PaceChart),
  { ssr: false, loading: () => <div className="aspect-video h-40 w-full" /> },
);
