import { KitchenBoard } from "@/components/kitchen/kitchen-board";
import { isDbConfigured } from "@/lib/mongodb";
import { listOrders } from "@/server/orders";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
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
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-800">
          Kitchen display
        </h1>
        <p className="text-sm text-muted-foreground">
          Real-time queue of orders that need to be prepared and plated.
        </p>
      </div>
      <KitchenBoard orders={orders} />
    </div>
  );
}
