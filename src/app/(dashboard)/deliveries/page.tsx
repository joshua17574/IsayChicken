import { Plus, Truck } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { DeliveriesTable } from "@/components/deliveries/deliveries-table";
import { DeliveryFilters } from "@/components/deliveries/delivery-filters";
import { DeliveryForm } from "@/components/deliveries/delivery-form";
import { DeliveryPagination } from "@/components/deliveries/delivery-pagination";
import { DeliverySummary } from "@/components/deliveries/delivery-summary";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Deliveries"
          icon={<Truck className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Deliveries"
        description="Monitor incoming deliveries and shipments."
        icon={<Truck className="h-6 w-6" />}
        actions={
          canManage ? (
            <DeliveryForm
              suppliers={suppliers}
              trigger={
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add Delivery
                </Button>
              }
            />
          ) : undefined
        }
      />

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

      <Card>
        <CardHeader className="border-b py-4">
          <CardTitle className="text-sm">Summary of Deliveries</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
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
        </CardContent>
      </Card>
    </div>
  );
}
