import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ClipboardList,
  ChartColumn,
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

type StatTone = "emerald" | "blue" | "rose" | "cyan" | "slate" | "amber";

const TONE_STYLES: Record<StatTone, string> = {
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  blue: "bg-blue-50 text-blue-700 ring-blue-100",
  rose: "bg-rose-50 text-rose-700 ring-rose-100",
  cyan: "bg-cyan-50 text-cyan-700 ring-cyan-100",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-100",
};

function StatCard({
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
  tone: StatTone;
}) {
  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm ring-1 ring-foreground/10 transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-black tracking-tight text-slate-950">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{hint}</p>
        </div>
        <div className={cn("rounded-2xl p-3 ring-1", TONE_STYLES[tone])}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
}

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
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-bold text-slate-950">{formatCurrency(value)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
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
  badge,
  badgeClass,
  sales,
  deliveries,
  payments,
}: {
  label: string;
  badge: string;
  badgeClass: string;
  sales: number;
  deliveries: number;
  payments: number;
}) {
  const total = sales + deliveries + payments;
  return (
    <div className="rounded-3xl bg-slate-50 p-5">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-500">{label}</p>
          <p className="text-2xl font-black text-slate-950">
            {formatCurrency(total)}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-bold text-white",
            badgeClass,
          )}
        >
          {badge}
        </span>
      </div>
      <div className="space-y-4">
        <PerformanceBar
          label="Sales"
          value={sales}
          total={total}
          barClass="bg-emerald-600"
        />
        <PerformanceBar
          label="Deliveries"
          value={deliveries}
          total={total}
          barClass="bg-cyan-600"
        />
        <PerformanceBar
          label="Payments"
          value={payments}
          total={total}
          barClass="bg-blue-600"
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
      className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-red-200 hover:bg-red-50/40"
    >
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-slate-100 p-3 text-slate-700 transition group-hover:bg-red-100 group-hover:text-red-600">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="font-bold text-slate-950">{title}</p>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
      </div>
      <ArrowRight className="h-5 w-5 text-slate-400 transition group-hover:text-red-600" />
    </Link>
  );
}

function formatPercent(part: number, whole: number): string {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) {
    return "0%";
  }
  return `${((part / whole) * 100).toFixed(1)}%`;
}

export function BusinessOverview({ data }: { data: BusinessOverviewData }) {
  const collectionRate = formatPercent(data.totalPayments, data.totalSales);
  const receivablesShare = formatPercent(data.receivables, data.totalSales);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Sales"
          value={formatCurrency(data.totalSales)}
          hint="All recorded sales"
          icon={ShoppingCart}
          tone="emerald"
        />
        <StatCard
          title="Total Payments"
          value={formatCurrency(data.totalPayments)}
          hint={`${collectionRate} collection rate`}
          icon={WalletCards}
          tone="blue"
        />
        <StatCard
          title="Receivables"
          value={formatCurrency(data.receivables)}
          hint={`${receivablesShare} of total sales`}
          icon={AlertTriangle}
          tone="rose"
        />
        <StatCard
          title="Deliveries"
          value={formatCurrency(data.totalDeliveries)}
          hint="Total delivery value"
          icon={Package}
          tone="cyan"
        />
        <StatCard
          title="Customers"
          value={String(data.totalCustomers)}
          hint="Active customer records"
          icon={Users}
          tone="slate"
        />
        <StatCard
          title="Suppliers"
          value={String(data.totalSuppliers)}
          hint="Active supplier records"
          icon={Truck}
          tone="amber"
        />
        <StatCard
          title="Today Sales"
          value={formatCurrency(data.today.sales)}
          hint="Sales generated today"
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          title="Today Payments"
          value={formatCurrency(data.today.payments)}
          hint="Cash collected today"
          icon={CreditCard}
          tone="blue"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white py-4 text-sm text-card-foreground shadow-sm ring-1 ring-foreground/10">
          <div className="px-4">
            <div className="font-heading flex items-center gap-2 text-lg font-black">
              <ChartColumn className="h-5 w-5 text-red-600" />
              Business Performance
            </div>
          </div>
          <div className="space-y-6 px-4">
            <PerformanceBlock
              label="Today"
              badge="Daily activity"
              badgeClass="bg-slate-900"
              sales={data.today.sales}
              deliveries={data.today.deliveries}
              payments={data.today.payments}
            />
            <PerformanceBlock
              label="This Month"
              badge="Monthly activity"
              badgeClass="bg-red-600"
              sales={data.thisMonth.sales}
              deliveries={data.thisMonth.deliveries}
              payments={data.thisMonth.payments}
            />
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white py-4 text-sm text-card-foreground shadow-sm ring-1 ring-foreground/10">
          <div className="px-4">
            <div className="font-heading flex items-center gap-2 text-lg font-black">
              <ClipboardList className="h-5 w-5 text-red-600" />
              Quick Operations
            </div>
          </div>
          <div className="space-y-3 px-4">
            <QuickOperation
              href="/sales"
              title="Create Chicken Sale"
              description="Sell packed chicken products"
              icon={ShoppingCart}
            />
            <QuickOperation
              href="/sales/grocery"
              title="Create Grocery Sale"
              description="Sell bodega grocery products"
              icon={ReceiptText}
            />
            <QuickOperation
              href="/payments/new"
              title="Record Payment"
              description="Apply payment to customer balance"
              icon={WalletCards}
            />
            <QuickOperation
              href="/purchases"
              title="Add Purchase Batch"
              description="Stock-in purchased grocery items"
              icon={PackagePlus}
            />
            <QuickOperation
              href="/inventory"
              title="Inventory Movement"
              description="Review stock in and stock out"
              icon={Boxes}
            />
          </div>
        </div>
      </div>
    </>
  );
}
