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

import {
  ACCENT_STYLES,
  type Accent,
} from "@/components/dashboard/accent-styles";
import { cn, formatCurrency } from "@/lib/utils";
import type { IncomeStatementReport } from "@/server/profit";

type Metric = {
  title: string;
  value: number;
  icon: LucideIcon;
  accent: Accent;
  hint?: string;
};

function metricsFor(report: IncomeStatementReport, hintSuffix: string): Metric[] {
  return [
    {
      title: "Gross Sales",
      value: report.grossSales,
      icon: Receipt,
      accent: "emerald",
      hint: hintSuffix,
    },
    {
      title: "Cost of Sales",
      value: report.costOfSales,
      icon: ChefHat,
      accent: "amber",
      hint: hintSuffix,
    },
    {
      title: "Gross Profit",
      value: report.grossProfit,
      icon: TrendingUp,
      accent: "lime",
      hint: hintSuffix,
    },
    {
      title: "Operating Expenses",
      value: report.operatingExpenses,
      icon: Coins,
      accent: "slate",
      hint: hintSuffix,
    },
    {
      title: "Net Income",
      value: report.netIncome,
      icon: Calculator,
      accent: report.netIncome >= 0 ? "teal" : "amber",
      hint: hintSuffix,
    },
  ];
}

function MetricCard({ title, value, icon: Icon, accent, hint }: Metric) {
  const styles = ACCENT_STYLES[accent];
  return (
    <div
      className={cn(
        "kpi-tile h-full w-full",
        styles.tile,
        styles.border,
      )}
    >
      <div className="relative z-[1] flex h-full items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/85">
            {title}
          </p>
          <p className="font-display text-[22px] font-extrabold leading-tight tracking-tight">
            {formatCurrency(value)}
          </p>
          {hint && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                styles.chip,
              )}
            >
              {hint}
            </span>
          )}
        </div>
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl",
            styles.icon,
          )}
        >
          <Icon className="h-5 w-5" />
        </span>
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
  const todayMetrics = metricsFor(today, "Today");
  const monthMetrics = metricsFor(month, "Month to date");

  return (
    <section aria-label="Income statement">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
          Income statement
        </h2>
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <PieChart className="h-3.5 w-3.5" />
          Gross Sales − Cost of Sales − Operating Expenses
        </p>
      </div>
      <div className="space-y-3">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Today
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {todayMetrics.map((metric) => (
              <MetricCard key={metric.title} {...metric} />
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-muted-foreground">
            Month to date
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {monthMetrics.map((metric) => (
              <MetricCard key={metric.title} {...metric} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
