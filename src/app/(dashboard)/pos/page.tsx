import { redirect } from "next/navigation";

import { ShoppingCart } from "lucide-react";

import { PosScreen } from "@/components/pos/pos-screen";
import { PageHeader } from "@/components/layout/page-header";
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
      <PageHeader
        eyebrow="Cashier"
        title="Point of Sale"
        description="Build the order, take payment, print the receipt. Fast and simple."
        icon={<ShoppingCart className="h-6 w-6" />}
      />
      <PosScreen
        products={products}
        customers={customers}
        settings={settings}
      />
    </div>
  );
}
