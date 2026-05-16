"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatCurrency } from "@/lib/utils";

export type SalesChartData = { date: string; total: number }[];

export function SalesChartClient({ data }: { data: SalesChartData }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        No sales data yet. Complete some orders to see sales here.
      </div>
    );
  }
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: -10, bottom: 4 }}
        >
          <defs>
            <linearGradient id="salesArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22C55E" stopOpacity={0.45} />
              <stop offset="60%" stopColor="#16A34A" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#16A34A" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="salesStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#15803D" />
              <stop offset="100%" stopColor="#22C55E" />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="4 6"
            stroke="#E2E8F0"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: "#64748B" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(d: string) => d.slice(5)}
            dy={4}
          />
          <YAxis
            stroke="#94A3B8"
            tick={{ fontSize: 11, fill: "#64748B" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) =>
              v >= 1000 ? `₱${Math.round(v / 1000)}k` : `₱${v}`
            }
            width={48}
          />
          <Tooltip
            cursor={{ stroke: "#16A34A", strokeWidth: 1, strokeDasharray: 3 }}
            formatter={(value: number) => [formatCurrency(value), "Sales"]}
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #E2E8F0",
              fontSize: 12,
              boxShadow: "0 12px 32px -16px rgba(15,23,42,0.25)",
              padding: "8px 12px",
            }}
            labelStyle={{ fontWeight: 600, color: "#0F172A" }}
          />
          <Area
            type="monotone"
            dataKey="total"
            stroke="url(#salesStroke)"
            strokeWidth={2.5}
            fill="url(#salesArea)"
            activeDot={{
              r: 5,
              stroke: "#16A34A",
              strokeWidth: 2,
              fill: "#fff",
            }}
            dot={{ r: 0 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
