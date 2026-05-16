import { redirect } from "next/navigation";

import { SaleGroceryForm } from "@/components/sales/sale-grocery-form";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";
import { listAvailableProducts } from "@/server/products";

export const dynamic = "force-dynamic";

export default async function SaleGroceryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sale Grocery
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to record grocery sales.
        </div>
      </div>
    );
  }

  const [customers, products] = await Promise.all([
    listCustomers(),
    listAvailableProducts(),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Sale Grocery
        </h2>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 border-b border-slate-200 pb-2">
          <strong className="text-sm font-semibold text-slate-900">
            New Grocery Sale
          </strong>
        </div>
        <SaleGroceryForm customers={customers} products={products} />
      </div>
    </div>
  );
}
