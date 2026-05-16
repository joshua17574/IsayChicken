import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { DeliveriesTable } from "@/components/deliveries/deliveries-table";
import { DeliveryFilters } from "@/components/deliveries/delivery-filters";
import { DeliveryForm } from "@/components/deliveries/delivery-form";
import { DeliveryPagination } from "@/components/deliveries/delivery-pagination";
import { DeliverySummary } from "@/components/deliveries/delivery-summary";
import { Button } from "@/components/ui/button";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  listDeliveriesPaged,
  summarizeDeliveries,
} from "@/server/deliveries";
import { listSuppliers } from "@/server/suppliers";

export const dynamic = "force-dynamic";

export default async function DeliveriesPage({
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
          Deliveries List
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to manage deliveries.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const dateFrom = (params.date_from ?? "").trim();
  const dateTo = (params.date_to ?? "").trim();
  const codeNumber = (params.code_number ?? "").trim();
  const receiptNumber = (params.receipt_number ?? "").trim();
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "50") || 50);

  const canManage = canAccess(user.role, ["admin", "manager"]);
  const filter = { dateFrom, dateTo, codeNumber, receiptNumber };

  const [list, summary, suppliers] = await Promise.all([
    listDeliveriesPaged({ ...filter, page: pageNum, limit }),
    summarizeDeliveries(filter),
    canManage ? listSuppliers() : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Deliveries List
        </h2>
        {canManage ? (
          <DeliveryForm
            suppliers={suppliers}
            trigger={
              <Button type="button">
                <Plus className="h-4 w-4" /> Add Delivery
              </Button>
            }
          />
        ) : null}
      </div>

      <DeliveryFilters
        dateFrom={dateFrom}
        dateTo={dateTo}
        codeNumber={codeNumber}
        receiptNumber={receiptNumber}
      />

      <DeliverySummary
        filteredDeliveries={summary.filteredDeliveries}
        totalBags={summary.totalBags}
        totalKilos={summary.totalKilos}
        totalPieces={summary.totalPieces}
        totalAmount={summary.totalAmount}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Summary of Deliveries
          </strong>
        </div>
        <div className="p-4">
          <DeliveriesTable
            deliveries={list.items}
            suppliers={suppliers}
            canManage={canManage}
            totals={{
              totalBags: summary.totalBags,
              totalKilos: summary.totalKilos,
              totalPieces: summary.totalPieces,
              totalAmount: summary.totalAmount,
            }}
          />
          <DeliveryPagination page={list.page} totalPages={list.totalPages} />
        </div>
      </div>
    </div>
  );
}
