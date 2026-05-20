import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ChartColumn,
  ClipboardList,
  CreditCard,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  Truck,
  TrendingUp,
  Users,
  WalletCards,
  Package,
  type LucideIcon,
} from "lucide-react";

import { cn, formatCurrency } from "@/lib/utils";
import type {
  BusinessOverviewData,
  BusinessOverviewSectionKey as SectionKey,
} from "@/types";

export type { BusinessOverviewData, SectionKey };

/* ------------------------------------------------------------------ */
/*  Metric row — replaces generic bordered cards with clean rows       */
/* ------------------------------------------------------------------ */

type MetricTone = "emerald" | "blue" | "rose" | "cyan" | "slate" | "amber";

const TONE_DOT: Record<MetricTone, string> = {
  emerald: "bg-emerald-500",
  blue: "bg-blue-500",
  rose: "bg-rose-500",
  cyan: "bg-cyan-500",
  slate: "bg-slate-400",
  amber: "bg-amber-500",
};

const TONE_ICON: Record<MetricTone, string> = {
  emerald: "bg-emerald-50 text-emerald-600",
  blue: "bg-blue-50 text-blue-600",
  rose: "bg-rose-50 text-rose-600",
  cyan: "bg-cyan-50 text-cyan-600",
  slate: "bg-slate-100 text-slate-600",
  amber: "bg-amber-50 text-amber-600",
};

function MetricItem({
  title,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: MetricTone;
}) {
  return (
    <div className="group flex items-center gap-4 rounded-xl p-4 transition-colors duration-200 hover:bg-slate-50">
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105",
          TONE_ICON[tone],
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="mt-0.5 text-xl font-bold tabular-nums tracking-tight text-slate-900">
          {value}
        </p>
      </div>
      <span
        className={cn("h-2 w-2 shrink-0 rounded-full", TONE_DOT[tone])}
        aria-hidden
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Performance comparison — today vs. month                           */
/* ------------------------------------------------------------------ */

function PerformanceBar({
  label,
  value,
  total,
  barClass,
}: {
  label: string;
  value: number;
  total: number;
  barClass: string;
}) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-semibold tabular-nums text-slate-900">
          {formatCurrency(value)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            barClass,
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function PerformanceBlock({
  label,
  badge,
  sales,
  deliveries,
  payments,
}: {
  label: string;
  badge: string;
  sales: number;
  deliveries: number;
  payments: number;
}) {
  const total = sales + deliveries + payments;
  return (
    <div className="space-y-4 rounded-xl bg-slate-50/80 p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="text-xl font-bold tabular-nums tracking-tight text-slate-900">
            {formatCurrency(total)}
          </p>
        </div>
        <span className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">
          {badge}
        </span>
      </div>
      <div className="space-y-3">
        <PerformanceBar
          label="Sales"
          value={sales}
          total={total}
          barClass="bg-emerald-500"
        />
        <PerformanceBar
          label="Deliveries"
          value={deliveries}
          total={total}
          barClass="bg-slate-400"
        />
        <PerformanceBar
          label="Payments"
          value={payments}
          total={total}
          barClass="bg-blue-500"
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Quick operation link                                                */
/* ------------------------------------------------------------------ */

function QuickOperation({
  href,
  title,
  description,
  icon: Icon,
}: {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between rounded-xl p-3 transition-all duration-200 hover:bg-slate-50 active:scale-[0.99]"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition-colors duration-200 group-hover:bg-slate-900 group-hover:text-white">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="text-xs text-slate-500">{description}</p>
        </div>
      </div>
      <ArrowRight className="h-4 w-4 text-slate-300 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-slate-600" />
    </Link>
  );
}

function formatPercent(part: number, whole: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) {
    return "0%";
  }
  return `${((part / whole) * 100).toFixed(1)}%`;
}

/* ------------------------------------------------------------------ */
/*  Main layout — asymmetric bento grid                                */
/* ------------------------------------------------------------------ */

export function BusinessOverview({ data }: { data: BusinessOverviewData }) {
  const collectionRate = formatPercent(data.totalPayments, data.totalSales);
  const receivablesShare = formatPercent(data.receivables, data.totalSales);

  return (
    <div className="space-y-6">
      {/* Top metrics — 2fr / 1fr / 1fr asymmetric grid */}
      <div className="grid gap-px overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-200/50 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-white">
          <MetricItem
            title="Total sales"
            value={formatCurrency(data.totalSales)}
            hint="All recorded sales"
            icon={ShoppingCart}
            tone="emerald"
          />
        </div>
        <div className="bg-white">
          <MetricItem
            title="Total payments"
            value={formatCurrency(data.totalPayments)}
            hint={`${collectionRate} collection rate`}
            icon={WalletCards}
            tone="blue"
          />
        </div>
        <div className="bg-white">
          <MetricItem
            title="Receivables"
            value={formatCurrency(data.receivables)}
            hint={`${receivablesShare} of total sales`}
            icon={AlertTriangle}
            tone="rose"
          />
        </div>
        <div className="bg-white">
          <MetricItem
            title="Deliveries"
            value={formatCurrency(data.totalDeliveries)}
            hint="Total delivery value"
            icon={Package}
            tone="cyan"
          />
        </div>
      </div>

      {/* Secondary row — smaller counts */}
      <div className="grid gap-px overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-200/50 sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-white">
          <MetricItem
            title="Customers"
            value={String(data.totalCustomers)}
            hint="Active records"
            icon={Users}
            tone="slate"
          />
        </div>
        <div className="bg-white">
          <MetricItem
            title="Suppliers"
            value={String(data.totalSuppliers)}
            hint="Active records"
            icon={Truck}
            tone="amber"
          />
        </div>
        <div className="bg-white">
          <MetricItem
            title="Today sales"
            value={formatCurrency(data.today.sales)}
            hint="Generated today"
            icon={TrendingUp}
            tone="emerald"
          />
        </div>
        <div className="bg-white">
          <MetricItem
            title="Today payments"
            value={formatCurrency(data.today.payments)}
            hint="Collected today"
            icon={CreditCard}
            tone="blue"
          />
        </div>
      </div>

      {/* Bottom section — performance + quick ops, asymmetric split */}
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Performance */}
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center gap-2">
            <ChartColumn className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold tracking-tight text-slate-900">
              Business performance
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <PerformanceBlock
              label="Today"
              badge="Daily"
              sales={data.today.sales}
              deliveries={data.today.deliveries}
              payments={data.today.payments}
            />
            <PerformanceBlock
              label="This month"
              badge="Monthly"
              sales={data.thisMonth.sales}
              deliveries={data.thisMonth.deliveries}
              payments={data.thisMonth.payments}
            />
          </div>
        </div>

        {/* Quick operations */}
        <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center gap-2 pb-2">
            <ClipboardList className="h-4 w-4 text-slate-400" />
            <h2 className="text-sm font-semibold tracking-tight text-slate-900">
              Quick operations
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            <QuickOperation
              href="/sales"
              title="Create chicken sale"
              description="Sell packed chicken products"
              icon={ShoppingCart}
            />
            <QuickOperation
              href="/sales/grocery"
              title="Create grocery sale"
              description="Sell bodega grocery products"
              icon={ReceiptText}
            />
            <QuickOperation
              href="/payments/new"
              title="Record payment"
              description="Apply payment to customer balance"
              icon={WalletCards}
            />
            <QuickOperation
              href="/purchases"
              title="Add purchase batch"
              description="Stock-in purchased grocery items"
              icon={PackagePlus}
            />
            <QuickOperation
              href="/inventory"
              title="Inventory movement"
              description="Review stock in and stock out"
              icon={Boxes}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
