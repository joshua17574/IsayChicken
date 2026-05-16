import Link from "next/link";
import { redirect } from "next/navigation";

import { BodegaStockMovementTable } from "@/components/inventory/bodega-stock-movement-table";
import { StockMovementFilters } from "@/components/inventory/stock-movement-filters";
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
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Bodega Stock Movement Inventory
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Bodega Stock Movement Inventory
        </h2>
        <Link
          href="/inventory/bodega"
          className="inline-flex h-9 items-center justify-center rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 no-print"
        >
          Refresh
        </Link>
      </div>

      <StockMovementFilters
        basePath="/inventory/bodega"
        search={search}
        startDate={startDate}
        endDate={endDate}
        placeholder="e.g. C10, ISOL, SUPOT #1"
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Bodega Stock Movement
          </strong>
          <div className="text-xs text-slate-500">
            {rows.length} {rows.length === 1 ? "product" : "products"}
          </div>
        </div>
        <div className="p-4">
          <BodegaStockMovementTable rows={rows} />
        </div>
      </div>
    </div>
  );
}
