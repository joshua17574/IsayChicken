import { redirect } from "next/navigation";

import { PosScreen } from "@/components/pos/pos-screen";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";
import { listAvailableProducts } from "@/server/products";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB and run the seed script to use the POS screen.
      </div>
    );
  }
  const [products, customers, settings] = await Promise.all([
    listAvailableProducts(),
    listCustomers(),
    getSettings(),
  ]);
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-brand-800">
          Point of Sale
        </h1>
        <p className="text-sm text-muted-foreground">
          Build the order, take payment, print the receipt. Fast and simple.
        </p>
      </div>
      <PosScreen
        products={products}
        customers={customers}
        settings={settings}
      />
    </div>
  );
}
