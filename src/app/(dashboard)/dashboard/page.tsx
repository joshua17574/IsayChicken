import { Suspense } from "react";
import { Gauge, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";

import { BusinessOverview } from "@/components/dashboard/business-overview";
import { IncomeStatementOverview } from "@/components/dashboard/income-statement-overview";
import { PageHeader } from "@/components/layout/page-header";
import { StatCardGridSkeleton } from "@/components/layout/page-skeletons";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { todayInTimezone } from "@/lib/date-range";
import { isDbConfigured } from "@/lib/mongodb";
import { getBusinessOverview } from "@/server/dashboard";
import { getIncomeStatement, type IncomeStatementReport } from "@/server/profit";
import type { BusinessOverviewData } from "@/types";

export const dynamic = "force-dynamic";

const EMPTY_OVERVIEW: BusinessOverviewData = {
  totalCustomers: 0,
  totalSuppliers: 0,
  totalSales: 0,
  totalDeliveries: 0,
  totalPayments: 0,
  receivables: 0,
  today: { sales: 0, deliveries: 0, payments: 0 },
  thisMonth: { sales: 0, deliveries: 0, payments: 0 },
};

function emptyIncome(startDate: string, endDate: string): IncomeStatementReport {
  return {
    startDate,
    endDate,
    grossSales: 0,
    costOfSales: 0,
    grossProfit: 0,
    operatingExpenses: 0,
    netIncome: 0,
    marginPercent: 0,
  };
}

async function BusinessOverviewSection({ dbReady }: { dbReady: boolean }) {
  const data = dbReady ? await getBusinessOverview() : EMPTY_OVERVIEW;
  return <BusinessOverview data={data} />;
}

async function IncomeStatementSection({
  dbReady,
  today,
  monthStart,
}: {
  dbReady: boolean;
  today: string;
  monthStart: string;
}) {
  const [todayIncome, monthIncome] = await Promise.all([
    dbReady
      ? getIncomeStatement({ startDate: today, endDate: today })
      : Promise.resolve(emptyIncome(today, today)),
    dbReady
      ? getIncomeStatement({ startDate: monthStart, endDate: today })
      : Promise.resolve(emptyIncome(monthStart, today)),
  ]);
  return <IncomeStatementOverview today={todayIncome} month={monthIncome} />;
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/login");
  }

  const dbReady = await isDbConfigured();
  const today = todayInTimezone();
  const monthStart = `${today.slice(0, 7)}-01`;
  const canViewIncome = canAccess(user.role, ["admin", "manager"]);
  const firstName = user.name?.split(" ")[0] ?? "Chef";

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

      {!dbReady && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-soft">
          MongoDB is not configured yet. Live business totals will appear here
          once the database is connected.
        </div>
      )}

      {/* Each tile group below streams in on its own — the welcome banner is
        sent to the client immediately, then the business overview and income
        statement flush in via <Suspense> as their server-side aggregations
        resolve, instead of blocking the whole page on the slowest query. */}
      <Suspense fallback={<StatCardGridSkeleton count={6} />}>
        <BusinessOverviewSection dbReady={dbReady} />
      </Suspense>

      {canViewIncome ? (
        <Suspense fallback={<StatCardGridSkeleton count={5} />}>
          <IncomeStatementSection
            dbReady={dbReady}
            today={today}
            monthStart={monthStart}
          />
        </Suspense>
      ) : null}

      {/* Sr-only header reference for SEO */}
      <span className="sr-only">
        <PageHeader title="Dashboard" />
      </span>
    </div>
  );
}
