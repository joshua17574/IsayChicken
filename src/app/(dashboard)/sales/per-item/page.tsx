import { redirect } from "next/navigation";

import { SaleLinesFilters } from "@/components/sales/sale-lines-filters";
import {
  SaleLinesTable,
  SaleLinesTotals,
} from "@/components/sales/sale-lines-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  listSaleLineCategories,
  listSaleLineProductNames,
  listSaleLines,
  summarizeSaleLines,
} from "@/server/sales";

export const dynamic = "force-dynamic";

function toArray(value: string | string[] | undefined): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  return [value].filter(Boolean);
}

export default async function SalePerItemPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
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
          Sale Per Item
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to view sale lines.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const single = (key: string) => {
    const raw = params[key];
    if (Array.isArray(raw)) return (raw[0] ?? "").trim();
    return (raw ?? "").trim();
  };
  const startDate = single("start_date");
  const endDate = single("end_date");
  const receiptNumber = single("receipt");
  const customerName = single("customer");
  const categories = toArray(params.categories);
  const products = toArray(params.products);

  const filter = {
    startDate,
    endDate,
    receiptNumber,
    customerName,
    categories,
    products,
  };

  const [lines, totals, availableCategories, availableProducts] =
    await Promise.all([
      listSaleLines(filter, { limit: 1000 }),
      summarizeSaleLines(filter),
      listSaleLineCategories(),
      listSaleLineProductNames(),
    ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sale Per Item
        </h2>
      </div>

      <SaleLinesFilters
        startDate={startDate}
        endDate={endDate}
        receiptNumber={receiptNumber}
        customerName={customerName}
        categories={categories}
        products={products}
        availableCategories={availableCategories}
        availableProducts={availableProducts}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Sale Lines
          </strong>
        </div>
        <div className="p-4">
          <SaleLinesTable lines={lines} />
          <SaleLinesTotals
            totalQuantity={totals.totalQuantity}
            grandTotal={totals.grandTotal}
          />
        </div>
      </div>
    </div>
  );
}
