import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  Truck,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

import { cn, formatCurrency } from "@/lib/utils";
import type {
  BusinessOverviewData,
  BusinessOverviewSectionKey as SectionKey,
} from "@/types";

export type { BusinessOverviewData, SectionKey };

function formatPercent(part: number, whole: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) {
    return "0%";
  }
  return `${((part / whole) * 100).toFixed(1)}%`;
}

function ratio(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0;
  return Math.min(100, Math.max(0, (part / whole) * 100));
}

function HeroSalesCard({
  total,
  today,
  month,
}: {
  total: number;
  today: number;
  month: number;
}) {
  return (
    <section
      aria-labelledby="hero-total-sales"
      className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_36px_-24px_rgba(15,23,42,0.18)]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-red-200 to-transparent"
      />
      <div className="flex flex-col gap-1">
        <p
          id="hero-total-sales"
          className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500"
        >
          Total sales
          <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold tracking-normal text-slate-600">
            All time
          </span>
        </p>
        <p className="font-display text-4xl font-extrabold leading-none tracking-tight text-slate-950 tabular-nums sm:text-5xl">
          {formatCurrency(total)}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-0 divide-x divide-slate-200/80">
        <div className="pr-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            Today
          </p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
            {formatCurrency(today)}
          </p>
        </div>
        <div className="pl-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            This month
          </p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums text-slate-900">
            {formatCurrency(month)}
          </p>
        </div>
      </div>
    </section>
  );
}

function ProgressTile({
  label,
  value,
  percent,
  meterLabel,
  accent,
}: {
  label: string;
  value: number;
  percent: string;
  meterLabel: string;
  accent: "red" | "slate";
}) {
  const barClass =
    accent === "red"
      ? "bg-red-600"
      : "bg-slate-900";
  const pct = parseFloat(percent.replace("%", "")) || 0;
  return (
    <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_36px_-24px_rgba(15,23,42,0.14)]">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">
          {label}
        </p>
        <span className="rounded-full border border-slate-200 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-700">
          {percent}
        </span>
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tabular-nums tracking-tight text-slate-900">
        {formatCurrency(value)}
      </p>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn("h-full rounded-full transition-[width]", barClass)}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-slate-500">{meterLabel}</p>
    </section>
  );
}

function MetricStripItem({
  label,
  value,
  hint,
  icon: Icon,
  align,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  align: "first" | "middle" | "last";
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 px-5 py-4",
        align === "first" && "lg:pl-6",
        align === "last" && "lg:pr-6",
      )}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          {label}
        </p>
        <p className="mt-1 font-display text-xl font-bold tabular-nums tracking-tight text-slate-900">
          {value}
        </p>
        <p className="text-xs text-slate-500">{hint}</p>
      </div>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
        <Icon className="h-4 w-4" strokeWidth={2} />
      </span>
    </div>
  );
}

function PerformanceBar({
  label,
  value,
  total,
  accent,
}: {
  label: string;
  value: number;
  total: number;
  accent: "red" | "slate-900" | "slate-500";
}) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  const barClass =
    accent === "red"
      ? "bg-red-600"
      : accent === "slate-900"
      ? "bg-slate-900"
      : "bg-slate-400";
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-bold tabular-nums text-slate-950">
          {formatCurrency(value)}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn("h-full rounded-full", barClass)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function PerformanceBlock({
  label,
  hint,
  sales,
  deliveries,
  payments,
}: {
  label: string;
  hint: string;
  sales: number;
  deliveries: number;
  payments: number;
}) {
  const total = sales + deliveries + payments;
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-slate-500">
            {label}
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums tracking-tight text-slate-950">
            {formatCurrency(total)}
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500">{hint}</span>
      </div>
      <div className="space-y-3">
        <PerformanceBar
          label="Sales"
          value={sales}
          total={total}
          accent="red"
        />
        <PerformanceBar
          label="Deliveries"
          value={deliveries}
          total={total}
          accent="slate-900"
        />
        <PerformanceBar
          label="Payments"
          value={payments}
          total={total}
          accent="slate-500"
        />
      </div>
    </div>
  );
}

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
      className="group flex items-center gap-3 rounded-2xl border border-transparent px-3 py-3 transition hover:border-slate-200 hover:bg-slate-50 active:scale-[0.99]"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-red-50 group-hover:text-red-600">
        <Icon className="h-4 w-4" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="truncate text-xs text-slate-500">{description}</p>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-red-600" />
    </Link>
  );
}

export function BusinessOverview({ data }: { data: BusinessOverviewData }) {
  const collectionRate = formatPercent(data.totalPayments, data.totalSales);
  const receivablesShare = formatPercent(data.receivables, data.totalSales);
  const paymentsPct = ratio(data.totalPayments, data.totalSales);
  const receivablesPct = ratio(data.receivables, data.totalSales);

  return (
    <>
      {/* KPI bento — hero sales tile + two stacked progress tiles */}
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <HeroSalesCard
          total={data.totalSales}
          today={data.today.sales}
          month={data.thisMonth.sales}
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <ProgressTile
            label="Total payments"
            value={data.totalPayments}
            percent={`${paymentsPct.toFixed(0)}%`}
            meterLabel={`${collectionRate} collection rate`}
            accent="red"
          />
          <ProgressTile
            label="Receivables"
            value={data.receivables}
            percent={`${receivablesPct.toFixed(0)}%`}
            meterLabel={`${receivablesShare} of total sales`}
            accent="slate"
          />
        </div>
      </div>

      {/* Compact secondary metrics — single shared surface, separated with divide-x */}
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
          <MetricStripItem
            label="Deliveries"
            value={formatCurrency(data.totalDeliveries)}
            hint="Total delivery value"
            icon={Truck}
            align="first"
          />
          <MetricStripItem
            label="Today payments"
            value={formatCurrency(data.today.payments)}
            hint="Cash collected today"
            icon={WalletCards}
            align="middle"
          />
          <MetricStripItem
            label="Customers"
            value={String(data.totalCustomers)}
            hint="Active customer records"
            icon={Users}
            align="middle"
          />
          <MetricStripItem
            label="Suppliers"
            value={String(data.totalSuppliers)}
            hint="Active supplier records"
            icon={Boxes}
            align="last"
          />
        </div>
      </div>

      {/* Business performance + quick operations — asymmetric split */}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <section className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_36px_-24px_rgba(15,23,42,0.14)]">
          <header className="flex items-baseline justify-between">
            <h2 className="font-display text-base font-bold tracking-tight text-slate-950">
              Business performance
            </h2>
            <p className="text-xs text-slate-500">Sales · deliveries · payments</p>
          </header>
          <div className="grid gap-4 lg:grid-cols-2">
            <PerformanceBlock
              label="Today"
              hint="Daily activity"
              sales={data.today.sales}
              deliveries={data.today.deliveries}
              payments={data.today.payments}
            />
            <PerformanceBlock
              label="This month"
              hint="Monthly activity"
              sales={data.thisMonth.sales}
              deliveries={data.thisMonth.deliveries}
              payments={data.thisMonth.payments}
            />
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_18px_36px_-24px_rgba(15,23,42,0.14)]">
          <header className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold tracking-tight text-slate-950">
              Quick actions
            </h2>
            <ClipboardList className="h-4 w-4 text-slate-400" strokeWidth={2} />
          </header>
          <div className="flex flex-col gap-1">
            <QuickOperation
              href="/sales"
              title="New chicken sale"
              description="Sell packed chicken products"
              icon={ShoppingCart}
            />
            <QuickOperation
              href="/sales/grocery"
              title="New grocery sale"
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
        </section>
      </div>
    </>
  );
}
