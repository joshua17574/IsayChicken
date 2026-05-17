import { ArrowLeftRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { BodegaStockMovementTable } from "@/components/inventory/bodega-stock-movement-table";
import { StockMovementFilters } from "@/components/inventory/stock-movement-filters";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listBodegaStockMovements } from "@/server/stockMovement";

export const dynamic = "force-dynamic";

export default async function BodegaInventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Stock"
          title="Bodega Stock Movement"
          icon={<ArrowLeftRight className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to view bodega stock movement inventory.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const search = (params.q ?? "").trim();
  const startDate = (params.start ?? "").trim();
  const endDate = (params.end ?? "").trim();

  const rows = await listBodegaStockMovements({
    search,
    startDate,
    endDate,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Stock"
        title="Bodega Stock Movement"
        description="Track stock ins and outs for bodega products."
        icon={<ArrowLeftRight className="h-6 w-6" />}
        actions={
          <Button asChild variant="outline" className="no-print">
            <Link href="/inventory/bodega">Refresh</Link>
          </Button>
        }
      />

      <StockMovementFilters
        basePath="/inventory/bodega"
        search={search}
        startDate={startDate}
        endDate={endDate}
        placeholder="e.g. C10, ISOL, SUPOT #1"
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">Bodega Stock Movement</CardTitle>
          <span className="text-xs text-muted-foreground">
            {rows.length} {rows.length === 1 ? "product" : "products"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <BodegaStockMovementTable rows={rows} />
        </CardContent>
      </Card>
    </div>
  );
}
