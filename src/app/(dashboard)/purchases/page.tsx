import { Plus, ShoppingBag } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { PurchaseFilters } from "@/components/purchases/purchase-filters";
import { PurchaseForm } from "@/components/purchases/purchase-form";
import { PurchasePagination } from "@/components/purchases/purchase-pagination";
import { PurchaseSummary } from "@/components/purchases/purchase-summary";
import { PurchasesTable } from "@/components/purchases/purchases-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  listPurchaseBatchesPaged,
  summarizePurchaseBatches,
} from "@/server/purchases";
import { listSuppliers } from "@/server/suppliers";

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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Purchase Batches"
          icon={<ShoppingBag className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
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
  const [list, summary, suppliers] = await Promise.all([
    listPurchaseBatchesPaged({ ...filter, page: pageNum, limit }),
    summarizePurchaseBatches(filter),
    canManage ? listSuppliers() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Purchase Batches"
        description="Track and manage purchase orders from suppliers."
        icon={<ShoppingBag className="h-6 w-6" />}
        actions={
          canManage ? (
            <PurchaseForm
              suppliers={suppliers}
              trigger={
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add Purchase Batch
                </Button>
              }
            />
          ) : undefined
        }
      />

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

      <Card>
        <CardHeader className="border-b py-4">
          <CardTitle className="text-sm">Purchase Records</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <PurchasesTable
            batches={list.items}
            suppliers={suppliers}
            canManage={canManage}
            totalItems={summary.totalItems}
            grandTotal={summary.grandTotal}
          />
          <PurchasePagination page={list.page} totalPages={list.totalPages} />
        </CardContent>
      </Card>
    </div>
  );
}
