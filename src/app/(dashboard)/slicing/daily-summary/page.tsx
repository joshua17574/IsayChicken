import { History } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { DailySummaryFilters } from "@/components/slicing/daily-summary-filters";
import { DailySummaryTable } from "@/components/slicing/daily-summary-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Slice Daily Summary"
          icon={<History className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Slice Daily Summary"
        description="Aggregated daily slicing totals at a glance."
        icon={<History className="h-6 w-6" />}
      />

      <DailySummaryFilters
        startDate={startDate}
        endDate={endDate}
        slicedProductId={slicedProductId === "0" ? "" : slicedProductId}
        products={products}
      />

      <Card>
        <CardHeader className="border-b py-4">
          <CardTitle className="text-sm">Daily Slice Totals</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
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
        </CardContent>
      </Card>
    </div>
  );
}
