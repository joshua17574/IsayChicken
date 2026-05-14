import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { OrdersTable } from "@/components/orders/orders-table";
import { isDbConfigured } from "@/lib/mongodb";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { listOrders } from "@/server/orders";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-800">
          Orders
        </h1>
        <p className="text-sm text-muted-foreground">
          Browse, filter, and manage every order at the store.
        </p>
      </div>
      <Tabs defaultValue="all">
        <TabsList className="flex w-full max-w-xl flex-wrap">
          <TabsTrigger value="all">All ({all.length})</TabsTrigger>
          {ORDER_STATUSES.map((s) => (
            <TabsTrigger key={s} value={s}>
              {ORDER_STATUS_LABELS[s]} (
              {
                {
                  pending,
                  preparing,
                  ready,
                  completed,
                  cancelled,
                }[s].length
              }
              )
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="all">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={all} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="pending">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={pending} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="preparing">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={preparing} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="ready">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={ready} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="completed">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={completed} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="cancelled">
          <Card>
            <CardContent className="p-0">
              <OrdersTable orders={cancelled} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
