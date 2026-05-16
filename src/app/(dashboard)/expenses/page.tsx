import { Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ExpensesBodegaFilters } from "@/components/expenses/expenses-bodega-filters";
import { ExpensesBodegaTable } from "@/components/expenses/expenses-bodega-table";
import { Button } from "@/components/ui/button";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listExpenseBodegasPaged } from "@/server/expensesBodega";

export const dynamic = "force-dynamic";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function parsePage(value?: string): number {
  if (!value) return 1;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
}

export default async function ExpensesBodegaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Expenses (Bodega)
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to track bodega expenses.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const search = (params.q ?? "").trim();
  const startDate = params.start ?? "";
  const endDate = params.end ?? "";
  const page = parsePage(params.page);
  const limit = 50;
  const canManage = canAccess(user.role, ["admin", "manager"]);

  const result = await listExpenseBodegasPaged({
    search,
    startDate,
    endDate,
    page,
    limit,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Expenses (Bodega)
        </h2>
        <Button
          asChild
          type="button"
          className="bg-blue-600 text-white hover:bg-blue-700"
        >
          <Link href="/expenses/new">
            <Plus className="h-4 w-4" /> Add Expense
          </Link>
        </Button>
      </div>

      <ExpensesBodegaFilters
        search={search}
        startDate={startDate}
        endDate={endDate}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Bodega Expenses
          </strong>
          <div className="text-xs text-slate-500">
            {result.total} {result.total === 1 ? "entry" : "entries"} · Total ₱
            {decFmt.format(result.totalAmount)}
          </div>
        </div>
        <div className="p-4">
          <ExpensesBodegaTable
            rows={result.items}
            startIndex={(result.page - 1) * result.limit}
            totalAmount={result.totalAmount}
            canManage={canManage}
          />
        </div>
        {result.totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-sm text-slate-600 no-print">
            <span>
              Page {result.page} of {result.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <PageLink
                page={result.page - 1}
                disabled={result.page <= 1}
                params={params}
                label="Previous"
              />
              <PageLink
                page={result.page + 1}
                disabled={result.page >= result.totalPages}
                params={params}
                label="Next"
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function PageLink({
  page,
  disabled,
  params,
  label,
}: {
  page: number;
  disabled: boolean;
  params: Record<string, string | undefined>;
  label: string;
}) {
  if (disabled) {
    return (
      <span className="inline-flex h-9 cursor-not-allowed items-center justify-center rounded-md border border-slate-200 px-3 text-sm font-semibold text-slate-400">
        {label}
      </span>
    );
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  search.set("page", String(page));
  return (
    <Link
      href={`/expenses?${search.toString()}`}
      className="inline-flex h-9 items-center justify-center rounded-md border border-blue-200 bg-white px-3 text-sm font-semibold text-blue-700 shadow-sm transition-colors hover:bg-blue-50"
    >
      {label}
    </Link>
  );
}
