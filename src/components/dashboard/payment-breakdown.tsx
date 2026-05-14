"use client";

import { useMemo } from "react";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import { formatCurrency } from "@/lib/utils";

const PALETTE: Record<string, string> = {
  cash: "#16A34A",
  gcash: "#0EA5E9",
  card: "#FB923C",
  split: "#A855F7",
};
const FALLBACK = ["#16A34A", "#0EA5E9", "#FB923C", "#A855F7", "#FACC15"];

export type PaymentBreakdownDatum = {
  key: string;
  label: string;
  value: number;
};

export function PaymentBreakdown({ data }: { data: PaymentBreakdownDatum[] }) {
  const rows = useMemo(
    () => data.filter((d) => d.value > 0).sort((a, b) => b.value - a.value),
    [data],
  );
  const total = useMemo(
    () => rows.reduce((s, d) => s + d.value, 0),
    [rows],
  );

  if (rows.length === 0 || total === 0) {
    return (
      <div className="flex h-full min-h-[200px] items-center justify-center text-sm text-muted-foreground">
        No payment data for the selected range yet.
      </div>
    );
  }

  return (
    <div className="grid items-center gap-4 sm:grid-cols-[180px,1fr]">
      <div className="relative h-[180px] w-[180px] mx-auto">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              innerRadius={55}
              outerRadius={80}
              paddingAngle={2}
              stroke="#fff"
              strokeWidth={2}
            >
              {rows.map((row, i) => (
                <Cell
                  key={row.key}
                  fill={PALETTE[row.key] ?? FALLBACK[i % FALLBACK.length]}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                borderRadius: 12,
                border: "1px solid #e2e8f0",
                fontSize: 12,
                boxShadow: "0 8px 24px -12px rgba(15,23,42,0.18)",
              }}
              formatter={(value: number) => [formatCurrency(value), "Revenue"]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Total
          </span>
          <span className="text-base font-bold text-slate-900">
            {formatCurrency(total)}
          </span>
        </div>
      </div>
      <ul className="space-y-2">
        {rows.map((row, i) => {
          const pct = total > 0 ? (row.value / total) * 100 : 0;
          const color = PALETTE[row.key] ?? FALLBACK[i % FALLBACK.length];
          return (
            <li
              key={row.key}
              className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/80 px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block h-3 w-3 shrink-0 rounded-full"
                  style={{ backgroundColor: color }}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {row.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {pct.toFixed(1)}% of revenue
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-sm font-bold text-slate-900">
                {formatCurrency(row.value)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
