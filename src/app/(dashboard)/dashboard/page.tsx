import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  ShoppingCart,
  TrendingDown,
} from "lucide-react";
import { redirect } from "next/navigation";

import { BusinessOverview } from "@/components/dashboard/business-overview";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { cn, formatCurrency } from "@/lib/utils";
import { getBusinessOverview } from "@/server/dashboard";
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
  const owed = receivables > 0;
  const Icon = owed ? TrendingDown : CheckCircle2;
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-2xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        owed
          ? "border-rose-200/80 bg-rose-50/60"
          : "border-slate-200 bg-slate-50/60",
      )}
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            owed
              ? "bg-rose-100 text-rose-700"
              : "bg-slate-100 text-slate-700",
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              "text-sm font-semibold",
              owed ? "text-rose-800" : "text-slate-900",
            )}
          >
            {owed ? "Receivables need attention" : "Receivables are clear"}
          </p>
          <p className="text-xs text-slate-600">
            {owed ? (
              <>
                Customer balance outstanding:{" "}
                <span className="font-semibold tabular-nums text-rose-800">
                  {formatCurrency(receivables)}
                </span>
                .
              </>
            ) : (
              "No outstanding customer balance detected."
            )}
          </p>
        </div>
      </div>
      {owed && (
        <Link
          href="/payments"
          className="inline-flex items-center justify-center rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 active:scale-[0.98]"
        >
          View balances
        </Link>
      )}
    </div>
  );
}

function BusinessOverviewSkeleton() {
  return (
    <div className="space-y-4">
      {/* Hero + 2 stacked */}
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="h-44 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="h-24 animate-pulse rounded-3xl border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        </div>
      </div>
      {/* Strip */}
      <div className="h-20 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      {/* Performance + quick ops */}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white" />
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/login");
  }

  const dbReady = await isDbConfigured();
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
    <div className="space-y-5">
      {/* Header — left-aligned title with date chip + right-aligned actions.
        Sentence case, tight typography, tactile button press. */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
            <CalendarDays className="h-3.5 w-3.5 text-red-600" strokeWidth={2} />
            {currentDate}
          </span>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-[34px]">
            Executive dashboard
          </h1>
          <p className="max-w-xl text-sm text-slate-600">
            Real-time view of sales, deliveries, payments and outstanding
            receivables across your branches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canRecordSale && (
            <Link
              href="/sales"
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-sm font-semibold text-white shadow-[0_8px_24px_-12px_rgba(220,38,38,0.6)] transition hover:bg-red-700 active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4" strokeWidth={2} />
              New sale
            </Link>
          )}
          {canRecordPayment && (
            <Link
              href="/payments/new"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
            >
              <CreditCard className="h-4 w-4" strokeWidth={2} />
              Record payment
            </Link>
          )}
        </div>
      </header>

      {/* Receivables banner — neutral when clear, tinted when owed. */}
      <Suspense fallback={null}>
        <ReceivablesAlertSection dbReady={dbReady} />
      </Suspense>

      {!dbReady && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900">
          MongoDB is not configured yet. Live business totals will appear here
          once the database is connected.
        </div>
      )}

      {/* The business overview streams in via Suspense while the page-level
        auth check and date chip render immediately. */}
      <Suspense fallback={<BusinessOverviewSkeleton />}>
        <BusinessOverviewSection dbReady={dbReady} />
      </Suspense>
    </div>
  );
}
