"use client";

import {
  Calculator,
  ChefHat,
  Coins,
  PieChart,
  Receipt,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

import { cn, formatCurrency } from "@/lib/utils";
import type { IncomeStatementReport } from "@/server/profit";

type Metric = {
  title: string;
  value: number;
  icon: LucideIcon;
  tone: "emerald" | "amber" | "slate" | "teal";
};

const TONE_STYLES: Record<
  Metric["tone"],
  { icon: string; bg: string; text: string }
> = {
  emerald: {
    icon: "bg-emerald-50 text-emerald-600",
    bg: "bg-emerald-50/60",
    text: "text-emerald-700",
  },
  amber: {
    icon: "bg-amber-50 text-amber-600",
    bg: "bg-amber-50/60",
    text: "text-amber-700",
  },
  slate: {
    icon: "bg-slate-100 text-slate-600",
    bg: "bg-slate-50/60",
    text: "text-slate-700",
  },
  teal: {
    icon: "bg-teal-50 text-teal-600",
    bg: "bg-teal-50/60",
    text: "text-teal-700",
  },
};

function metricsFor(report: IncomeStatementReport): Metric[] {
  return [
    {
      title: "Gross sales",
      value: report.grossSales,
      icon: Receipt,
      tone: "emerald",
    },
    {
      title: "Cost of sales",
      value: report.costOfSales,
      icon: ChefHat,
      tone: "amber",
    },
    {
      title: "Gross profit",
      value: report.grossProfit,
      icon: TrendingUp,
      tone: "emerald",
    },
    {
      title: "Operating expenses",
      value: report.operatingExpenses,
      icon: Coins,
      tone: "slate",
    },
    {
      title: "Net income",
      value: report.netIncome,
      icon: Calculator,
      tone: report.netIncome >= 0 ? "teal" : "amber",
    },
  ];
}

function MetricTile({ title, value, icon: Icon, tone }: Metric) {
  const styles = TONE_STYLES[tone];
  return (
    <div className="group flex items-center gap-3 rounded-xl p-3 transition-colors duration-200 hover:bg-slate-50">
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105",
          styles.icon,
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
          {title}
        </p>
        <p
          className={cn(
            "text-lg font-bold tabular-nums tracking-tight text-slate-900",
            value < 0 && "text-rose-600",
          )}
        >
          {formatCurrency(value)}
        </p>
      </div>
    </div>
  );
}

export function IncomeStatementOverview({
  today,
  month,
}: {
  today: IncomeStatementReport;
  month: IncomeStatementReport;
}) {
  const todayMetrics = metricsFor(today);
  const monthMetrics = metricsFor(month);

  return (
    <section aria-label="Income statement" className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-1 md:flex-row md:items-center">
        <h2 className="text-sm font-semibold tracking-tight text-slate-900">
          Income statement
        </h2>
        <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
          <PieChart className="h-3 w-3" />
          Sales - Cost = Gross Profit - Expenses = Net Income
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Today */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Today so far
            </p>
            {today.marginPercent > 0 && (
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700">
                {today.marginPercent.toFixed(1)}% margin
              </span>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {todayMetrics.map((metric) => (
              <MetricTile key={metric.title} {...metric} />
            ))}
          </div>
        </div>

        {/* This month */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              This month to date
            </p>
            {month.marginPercent > 0 && (
              <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700">
                {month.marginPercent.toFixed(1)}% margin
              </span>
            )}
          </div>
          <div className="divide-y divide-slate-100">
            {monthMetrics.map((metric) => (
              <MetricTile key={metric.title} {...metric} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
