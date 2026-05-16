import { Gauge, Sparkles } from "lucide-react";

import {
  BusinessOverview,
  type BusinessOverviewData,
} from "@/components/dashboard/business-overview";
import { PageHeader } from "@/components/layout/page-header";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const SUMMARY_DATA: BusinessOverviewData = {
  totalCustomers: 108,
  totalSuppliers: 7,
  totalSales: 81_589_282.38,
  totalDeliveries: 64_644_562.65,
  totalPayments: 54_606_766.0,
  receivables: 26_982_516.38,
  today: {
    sales: 45_860.5,
    deliveries: 12_012.5,
    payments: 74_020.0,
  },
  thisMonth: {
    sales: 3_100_124.45,
    deliveries: 2_345_297.5,
    payments: 1_766_721.0,
  },
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const firstName = user?.name?.split(" ")[0] ?? "Chef";

  return (
    <div className="space-y-6">
      {/* Welcome / Page header */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-soft">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-brand-radial opacity-90"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-emerald-300/30 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-4">
            <span className="brand-gradient-vivid flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-emerald-glow ring-1 ring-white/40">
              <Gauge className="h-7 w-7" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-700">
                <Sparkles className="h-3 w-3" /> Dashboard
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Welcome back, {firstName}
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Here&rsquo;s a snapshot of how the shop is performing today and
                this month — fresh and crispy.
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-2 self-start rounded-full border border-emerald-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur sm:inline-flex">
            <span className="pulse-dot" />
            Live data feed
          </div>
        </div>
      </div>

      <BusinessOverview data={SUMMARY_DATA} />

      {/* Sr-only header reference for SEO */}
      <span className="sr-only">
        <PageHeader title="Dashboard" />
      </span>
    </div>
  );
}
