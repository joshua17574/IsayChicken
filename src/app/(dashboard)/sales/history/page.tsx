import { History } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { SalesHistoryFilters } from "@/components/sales/sales-history-filters";
import { SalesHistoryTable } from "@/components/sales/sales-history-table";
import { SalesPagination } from "@/components/sales/sales-pagination";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";
import { listSalesPaged, summarizeSales } from "@/server/sales";

export const dynamic = "force-dynamic";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default async function SalesHistoryPage({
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
          eyebrow="Revenue"
          title="Sales History"
          icon={<History className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to browse sales history.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const startDate = (params.start_date ?? "").trim();
  const endDate = (params.end_date ?? "").trim();
  const customerId = (params.customer_id ?? "").trim();
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "50") || 50);

  const canManage = canAccess(user.role, ["admin", "manager"]);
  const filter = { startDate, endDate, customerId };

  const [list, totals, customers] = await Promise.all([
    listSalesPaged({ ...filter, page: pageNum, limit }),
    summarizeSales(filter),
    listCustomers(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Sales History"
        description="Browse and search past sales transactions."
        icon={<History className="h-6 w-6" />}
      />

      <SalesHistoryFilters
        startDate={startDate}
        endDate={endDate}
        customerId={customerId === "0" ? "" : customerId}
        limit={limit}
        customers={customers}
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">Sales History</CardTitle>
          <div className="text-xs text-muted-foreground">
            {totals.count} {totals.count === 1 ? "sale" : "sales"} ·{" "}
            <span className="font-semibold text-foreground">
              ₱{decFmt.format(totals.totalAmount)}
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          <SalesHistoryTable
            sales={list.items}
            canManage={canManage}
            startIndex={(list.page - 1) * list.limit}
          />
          <SalesPagination
            basePath="/sales/history"
            page={list.page}
            totalPages={list.totalPages}
          />
        </CardContent>
      </Card>
    </div>
  );
}
