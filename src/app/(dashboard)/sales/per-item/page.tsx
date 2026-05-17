import { ListChecks } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { SaleLinesFilters } from "@/components/sales/sale-lines-filters";
import {
  SaleLinesTable,
  SaleLinesTotals,
} from "@/components/sales/sale-lines-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Revenue"
          title="Sale Per Item"
          icon={<ListChecks className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Sale Per Item"
        description="Drill down into individual sale line items."
        icon={<ListChecks className="h-6 w-6" />}
      />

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

      <Card>
        <CardHeader className="border-b py-4">
          <CardTitle className="text-sm">Sale Lines</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <SaleLinesTable lines={lines} />
          <SaleLinesTotals
            totalQuantity={totals.totalQuantity}
            grandTotal={totals.grandTotal}
          />
        </CardContent>
      </Card>
    </div>
  );
}
