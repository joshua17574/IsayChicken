import { Banknote, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { ExpensesBodegaFilters } from "@/components/expenses/expenses-bodega-filters";
import { ExpensesBodegaTable } from "@/components/expenses/expenses-bodega-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import {
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "@/lib/constants";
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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Stock"
          title="Expenses (Bodega)"
          icon={<Banknote className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to track bodega expenses.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const search = (params.q ?? "").trim();
  const rawCategory = (params.category ?? "").trim();
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(
    rawCategory,
  )
    ? (rawCategory as ExpenseCategory)
    : "";
  const startDate = params.start ?? "";
  const endDate = params.end ?? "";
  const page = parsePage(params.page);
  const limit = 50;
  const canManage = canAccess(user.role, ["admin", "manager"]);

  const result = await listExpenseBodegasPaged({
    search,
    category,
    startDate,
    endDate,
    page,
    limit,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Stock"
        title="Expenses (Bodega)"
        description="Track and manage bodega operating expenses."
        icon={<Banknote className="h-6 w-6" />}
        actions={
          <Button asChild>
            <Link href="/expenses/new">
              <Plus className="h-4 w-4" /> Add Expense
            </Link>
          </Button>
        }
      />

      <ExpensesBodegaFilters
        search={search}
        category={category}
        startDate={startDate}
        endDate={endDate}
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">Bodega Expenses</CardTitle>
          <span className="text-xs text-muted-foreground">
            {result.total} {result.total === 1 ? "entry" : "entries"} · Total ₱
            {decFmt.format(result.totalAmount)}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <ExpensesBodegaTable
            rows={result.items}
            startIndex={(result.page - 1) * result.limit}
            totalAmount={result.totalAmount}
            canManage={canManage}
          />
        </CardContent>
        {result.totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-sm text-muted-foreground no-print">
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
      </Card>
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
      <span className="inline-flex h-9 cursor-not-allowed items-center justify-center rounded-md border px-3 text-sm font-semibold text-muted-foreground">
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
      className="inline-flex h-9 items-center justify-center rounded-md border border-primary/20 bg-white px-3 text-sm font-semibold text-primary shadow-sm transition-colors hover:bg-primary/5"
    >
      {label}
    </Link>
  );
}
