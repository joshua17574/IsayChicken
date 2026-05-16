import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { PurchaseFilters } from "@/components/purchases/purchase-filters";
import { PurchaseForm } from "@/components/purchases/purchase-form";
import { PurchasePagination } from "@/components/purchases/purchase-pagination";
import { PurchaseSummary } from "@/components/purchases/purchase-summary";
import { PurchasesTable } from "@/components/purchases/purchases-table";
import { Button } from "@/components/ui/button";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  listPurchaseBatchesPaged,
  summarizePurchaseBatches,
} from "@/server/purchases";

export const dynamic = "force-dynamic";

function parseAmount(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export default async function PurchasesPage({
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
          Purchase Batches
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to manage purchase batches.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const dateFrom = (params.date_from ?? "").trim();
  const dateTo = (params.date_to ?? "").trim();
  const minTotalStr = (params.min_total ?? "").trim();
  const maxTotalStr = (params.max_total ?? "").trim();
  const minTotal = parseAmount(minTotalStr);
  const maxTotal = parseAmount(maxTotalStr);
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "25") || 25);

  const canManage = canAccess(user.role, ["admin", "manager"]);

  const filter = { dateFrom, dateTo, minTotal, maxTotal };
  const [list, summary] = await Promise.all([
    listPurchaseBatchesPaged({ ...filter, page: pageNum, limit }),
    summarizePurchaseBatches(filter),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Purchase Batches
        </h2>
        {canManage ? (
          <PurchaseForm
            trigger={
              <Button type="button">
                <Plus className="h-4 w-4" /> Add Purchase Batch
              </Button>
            }
          />
        ) : null}
      </div>

      <PurchaseFilters
        dateFrom={dateFrom}
        dateTo={dateTo}
        minTotal={minTotalStr}
        maxTotal={maxTotalStr}
      />

      <PurchaseSummary
        filteredBatches={summary.filteredBatches}
        totalItems={summary.totalItems}
        grandTotal={summary.grandTotal}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="p-4">
          <PurchasesTable
            batches={list.items}
            totalItems={summary.totalItems}
            grandTotal={summary.grandTotal}
          />
          <PurchasePagination page={list.page} totalPages={list.totalPages} />
        </div>
      </div>
    </div>
  );
}
