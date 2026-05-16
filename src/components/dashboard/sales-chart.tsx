"use client";

import dynamic from "next/dynamic";

import type { SalesChartData } from "@/components/dashboard/sales-chart-client";

const SalesChartClient = dynamic(
  () =>
    import("@/components/dashboard/sales-chart-client").then(
      (module) => module.SalesChartClient,
    ),
  {
    loading: () => (
      <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">
        Loading sales chart…
      </div>
    ),
    ssr: false,
  },
);

export function SalesChart({ data }: { data: SalesChartData }) {
  return <SalesChartClient data={data} />;
}
