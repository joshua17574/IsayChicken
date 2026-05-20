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
      <div className="flex flex-col gap-4 rounded-2xl border border-rose-200/60 bg-rose-50/50 p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-rose-800">
              Outstanding receivables
            </p>
            <p className="text-sm text-rose-600">
              Unpaid balance:{" "}
              <span className="font-semibold tabular-nums">{formatCurrency(receivables)}</span>
            </p>
          </div>
        </div>
        <Link
          href="/payments"
          className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-rose-700 active:scale-[0.98]"
        >
          View balances
        </Link>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-emerald-200/60 bg-emerald-50/50 p-5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
        <CheckCircle2 className="h-5 w-5" />
      </span>
      <div>
        <p className="text-sm font-semibold text-emerald-800">All clear</p>
        <p className="text-sm text-emerald-600">
          No outstanding customer balance.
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
    <div className="space-y-8">
      {/* Hero — left-aligned header with asymmetric layout */}
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-slate-500">
            <CalendarDays className="h-3.5 w-3.5" />
            {currentDate}
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tighter text-slate-950 sm:text-4xl">
            Dashboard
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-500">
            Customers, sales, deliveries, payments, and receivables at a glance.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canRecordSale && (
            <Link
              href="/sales"
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-slate-800 active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4" />
              New sale
            </Link>
          )}
          {canRecordPayment && (
            <Link
              href="/payments/new"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:bg-slate-50 active:scale-[0.98]"
            >
              <CreditCard className="h-4 w-4" />
              Record payment
            </Link>
          )}
        </div>
      </div>

      {/* Receivables status */}
      <Suspense fallback={null}>
        <ReceivablesAlertSection dbReady={dbReady} />
      </Suspense>

      {!dbReady && (
        <div className="rounded-xl border border-amber-200/60 bg-amber-50/50 p-4 text-sm text-amber-800">
          MongoDB is not configured. Live business totals appear once the database is connected.
        </div>
      )}

      {/* Business overview — streams in via Suspense */}
      <Suspense fallback={<StatCardGridSkeleton count={8} />}>
        <BusinessOverviewSection dbReady={dbReady} />
      </Suspense>

      {/* Income statement — admin/manager only */}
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
