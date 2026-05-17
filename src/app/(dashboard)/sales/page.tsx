import { Receipt } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { SaleForm } from "@/components/sales/sale-form";
import { Card, CardContent } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";
import { listAvailableProducts } from "@/server/products";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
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
          title="Sell Products"
          icon={<Receipt className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to process sales.
        </div>
      </div>
    );
  }

  const [customers, products] = await Promise.all([
    listCustomers(),
    listAvailableProducts(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Sell Products"
        description="Create new sales transactions for bodega products."
        icon={<Receipt className="h-6 w-6" />}
      />

      <Card>
        <CardContent className="p-6">
          <SaleForm
            customers={customers}
            products={products}
            source="bodega"
            title="Sale Bodega Products"
          />
        </CardContent>
      </Card>
    </div>
  );
}
