import { ChefHat } from "lucide-react";
import { redirect } from "next/navigation";

import { KitchenBoard } from "@/components/kitchen/kitchen-board";
import { PageHeader } from "@/components/layout/page-header";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listOrders } from "@/server/orders";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "kitchen"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to view the kitchen display.
      </div>
    );
  }
  const [pending, preparing, ready] = await Promise.all([
    listOrders({ status: "pending", limit: 100 }),
    listOrders({ status: "preparing", limit: 100 }),
    listOrders({ status: "ready", limit: 100 }),
  ]);
  const orders = [...pending, ...preparing, ...ready].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Kitchen"
        title="Kitchen display"
        description="Real-time queue of orders. Auto-refreshes every 30 seconds."
        icon={<ChefHat className="h-6 w-6" />}
      />
      <KitchenBoard orders={orders} />
    </div>
  );
}
