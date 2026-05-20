import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  ShoppingCart,
} from "lucide-react";
import { redirect } from "next/navigation";

import { BusinessOverview } from "@/components/dashboard/business-overview";
import { IncomeStatementOverview } from "@/components/dashboard/income-statement-overview";
import { StatCardGridSkeleton } from "@/components/layout/page-skeletons";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { todayInTimezone } from "@/lib/date-range";
import { isDbConfigured } from "@/lib/mongodb";
import { formatCurrency } from "@/lib/utils";
import { getBusinessOverview } from "@/server/dashboard";
import { getIncomeStatement, type IncomeStatementReport } from "@/server/profit";
import type { BusinessOverviewData } from "@/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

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

async function ReceivablesAlertSection({ dbReady }: { dbReady: boolean }) {
  const data = dbReady ? await getBusinessOverview() : EMPTY_OVERVIEW;
  const receivables = data.receivables ?? 0;
  return <ReceivablesAlert receivables={receivables} />;
}

function ReceivablesAlert({ receivables }: { receivables: number }) {
  if (receivables > 0) {
    return (
      <div className="flex flex-col gap-3 rounded-3xl border border-rose-200 bg-rose-50 p-5 shadow-sm ring-1 ring-foreground/10 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-white p-3 text-rose-600 shadow-sm">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <p className="font-black text-rose-700">
              Outstanding receivables need attention
            </p>
            <p className="text-sm text-rose-600">
              Current unpaid customer balance is{" "}
              <strong>{formatCurrency(receivables)}</strong>.
            </p>
          </div>
        </div>
        <Link
          href="/payments"
          className="inline-flex items-center justify-center rounded-2xl bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
        >
          View Balances
        </Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-3xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm ring-1 ring-foreground/10">
      <div className="rounded-2xl bg-white p-3 text-emerald-600 shadow-sm">
        <CheckCircle2 className="h-6 w-6" />
      </div>
      <div>
        <p className="font-black text-emerald-700">Receivables are clear</p>
        <p className="text-sm text-emerald-600">
          No outstanding customer balance detected.
        </p>
      </div>
    </div>
  );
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
  const canRecordSale = canAccess(user.role, ["admin", "manager", "cashier"]);
  const canRecordPayment = canAccess(user.role, [
    "admin",
    "manager",
    "cashier",
  ]);
  const currentDate = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Executive Dashboard hero — date + title + quick-action CTAs */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-red-600">
            <CalendarDays className="h-4 w-4" />
            {currentDate}
          </div>
          <h1 className="mt-2 font-display text-3xl font-black tracking-tight text-slate-950">
            Executive Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time overview of customers, sales, deliveries, payments, and
            receivables.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canRecordSale && (
            <Link
              href="/sales"
              className="inline-flex items-center gap-2 rounded-2xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-red-700"
            >
              <ShoppingCart className="h-4 w-4" />
              New Sale
            </Link>
          )}
          {canRecordPayment && (
            <Link
              href="/payments/new"
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <CreditCard className="h-4 w-4" />
              Record Payment
            </Link>
          )}
        </div>
      </div>

      {/* Receivables status banner */}
      <Suspense fallback={null}>
        <ReceivablesAlertSection dbReady={dbReady} />
      </Suspense>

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
      <Suspense fallback={<StatCardGridSkeleton count={8} />}>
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
    </div>
  );
}
