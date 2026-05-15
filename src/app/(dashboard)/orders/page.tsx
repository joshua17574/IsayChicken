import { ClipboardList } from "lucide-react";
import { redirect } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { OrdersTable } from "@/components/orders/orders-table";
import { PageHeader } from "@/components/layout/page-header";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { listOrders } from "@/server/orders";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier", "kitchen"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to view orders.
      </div>
    );
  }
  const [all, pending, preparing, ready, completed, cancelled] =
    await Promise.all([
      listOrders({ limit: 200 }),
      listOrders({ status: "pending", limit: 100 }),
      listOrders({ status: "preparing", limit: 100 }),
      listOrders({ status: "ready", limit: 100 }),
      listOrders({ status: "completed", limit: 100 }),
      listOrders({ status: "cancelled", limit: 100 }),
    ]);

  const buckets = { pending, preparing, ready, completed, cancelled };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Orders"
        description="Browse, filter, and manage every order at the store."
        icon={<ClipboardList className="h-6 w-6" />}
      />
      <Tabs defaultValue="all">
        <div className="overflow-x-auto">
          <TabsList className="inline-flex h-auto flex-nowrap gap-1 rounded-2xl border border-slate-200 bg-white/60 p-1 shadow-sm backdrop-blur">
            <TabsTrigger
              value="all"
              className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-slate-900 data-[state=active]:to-slate-700 data-[state=active]:text-white data-[state=active]:shadow-soft"
            >
              All
              <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700 data-[state=active]:bg-white/20">
                {all.length}
              </span>
            </TabsTrigger>
            {ORDER_STATUSES.map((s) => (
              <TabsTrigger
                key={s}
                value={s}
              >
                {ORDER_STATUS_LABELS[s]}
                <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700">
                  {buckets[s].length}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={all} />
            </CardContent>
          </Card>
        </TabsContent>
        {ORDER_STATUSES.map((s) => (
          <TabsContent key={s} value={s} className="mt-4">
            <Card>
              <CardContent className="p-0">
                <OrdersTable orders={buckets[s]} />
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
