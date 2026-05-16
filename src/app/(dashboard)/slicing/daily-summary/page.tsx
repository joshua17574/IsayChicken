import { redirect } from "next/navigation";

import { DailySummaryFilters } from "@/components/slicing/daily-summary-filters";
import { DailySummaryTable } from "@/components/slicing/daily-summary-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listAvailableProducts } from "@/server/products";
import {
  listSliceDailySummary,
  summarizeSliceRecords,
} from "@/server/slicing";

export const dynamic = "force-dynamic";

export default async function SliceDailySummaryPage({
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
          Slice Daily Summary
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to view slicing summaries.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const startDate = (params.start_date ?? "").trim();
  const endDate = (params.end_date ?? "").trim();
  const slicedProductId = (params.product_id ?? "").trim();

  const filter = { startDate, endDate, slicedProductId };

  const [rows, totals, products] = await Promise.all([
    listSliceDailySummary(filter),
    summarizeSliceRecords(filter),
    listAvailableProducts(),
  ]);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
        Slice Daily Summary
      </h2>

      <DailySummaryFilters
        startDate={startDate}
        endDate={endDate}
        slicedProductId={slicedProductId === "0" ? "" : slicedProductId}
        products={products}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Daily Slice Totals
          </strong>
        </div>
        <div className="p-4">
          <DailySummaryTable
            rows={rows}
            totals={{
              quantityToSlice: totals.quantityToSlice,
              actualSlicedPcs: totals.actualSlicedPcs,
              actualPacks: totals.actualPacks,
              variance: totals.variance,
              kilos: totals.kilos,
              bags: totals.bags,
            }}
          />
        </div>
      </div>
    </div>
  );
}
