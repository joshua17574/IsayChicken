import { Plus, Scissors } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { HistoryFilters } from "@/components/slicing/history-filters";
import { SliceForm } from "@/components/slicing/slice-form";
import { SliceHistoryTable } from "@/components/slicing/slice-history-table";
import { SlicePagination } from "@/components/slicing/slice-pagination";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listAvailableProducts } from "@/server/products";
import {
  listSliceRecordsPaged,
  summarizeSliceRecords,
} from "@/server/slicing";

export const dynamic = "force-dynamic";

export default async function SliceHistoryPage({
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
          title="Slice History"
          icon={<Scissors className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage slicing records.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const startDate = (params.start_date ?? "").trim();
  const endDate = (params.end_date ?? "").trim();
  const slicedProductId = (params.product_id ?? "").trim();
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "50") || 50);

  const canManage = canAccess(user.role, ["admin", "manager"]);
  const filter = { startDate, endDate, slicedProductId };

  const [list, totals, products] = await Promise.all([
    listSliceRecordsPaged({ ...filter, page: pageNum, limit }),
    summarizeSliceRecords(filter),
    listAvailableProducts(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Slice History"
        description="View past slicing records and production data."
        icon={<Scissors className="h-6 w-6" />}
        actions={
          canManage ? (
            <SliceForm
              products={products}
              trigger={
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add New Slicing
                </Button>
              }
            />
          ) : undefined
        }
      />

      <HistoryFilters
        startDate={startDate}
        endDate={endDate}
        slicedProductId={slicedProductId === "0" ? "" : slicedProductId}
        limit={limit}
        products={products}
      />

      <Card>
        <CardHeader className="border-b py-4">
          <CardTitle className="text-sm">Slice History</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <SliceHistoryTable
            records={list.items}
            products={products}
            canManage={canManage}
            totals={{
              quantityToSlice: totals.quantityToSlice,
              actualSlicedPcs: totals.actualSlicedPcs,
              actualPacks: totals.actualPacks,
              variance: totals.variance,
              kilos: totals.kilos,
              bags: totals.bags,
            }}
          />
          <SlicePagination
            basePath="/slicing/history"
            page={list.page}
            totalPages={list.totalPages}
          />
        </CardContent>
      </Card>
    </div>
  );
}
