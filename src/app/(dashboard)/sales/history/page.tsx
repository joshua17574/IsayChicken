import { redirect } from "next/navigation";

import { SalesHistoryFilters } from "@/components/sales/sales-history-filters";
import { SalesHistoryTable } from "@/components/sales/sales-history-table";
import { SalesPagination } from "@/components/sales/sales-pagination";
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
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sales History
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sales History
        </h2>
      </div>

      <SalesHistoryFilters
        startDate={startDate}
        endDate={endDate}
        customerId={customerId === "0" ? "" : customerId}
        limit={limit}
        customers={customers}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Sales History
          </strong>
          <div className="text-xs text-slate-500">
            {totals.count} {totals.count === 1 ? "sale" : "sales"} ·{" "}
            <span className="font-semibold text-slate-900">
              ₱{decFmt.format(totals.totalAmount)}
            </span>
          </div>
        </div>
        <div className="p-4">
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
        </div>
      </div>
    </div>
  );
}
