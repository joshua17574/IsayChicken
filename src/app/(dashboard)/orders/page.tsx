import { Card, CardContent } from "@/components/ui/card";
import { OrdersTable } from "@/components/orders/orders-table";
import { PageHeader } from "@/components/layout/page-header";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { isDbConfigured } from "@/lib/mongodb";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/constants";
import {
  countOrdersByStatus,
  listOrdersPaginated,
} from "@/server/orders";
import { OrdersTabs } from "@/components/orders/orders-tabs";

export const dynamic = "force-dynamic";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: {
    status?: string;
    q?: string;
    type?: string;
    payment?: string;
    page?: string;
    pageSize?: string;
  };
}) {
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to view orders.
      </div>
    );
  }
  const status: OrderStatus | "all" = (
    ORDER_STATUSES as readonly string[]
  ).includes(searchParams.status ?? "")
    ? ((searchParams.status as OrderStatus) ?? "all")
    : "all";

  const page = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);
  const pageSize = Math.min(
    200,
    Math.max(10, Number.parseInt(searchParams.pageSize ?? "50", 10) || 50),
  );

  const [list, counts] = await Promise.all([
    listOrdersPaginated({
      status,
      q: searchParams.q,
      orderType: searchParams.type,
      paymentMethod: searchParams.payment,
      page,
      pageSize,
    }),
    countOrdersByStatus(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Orders"
        description={`Browse, filter, and manage every order at the store. ${counts.all.toLocaleString()} total orders.`}
      />
      <OrdersTabs
        active={status}
        counts={{
          all: counts.all,
          pending: counts.pending,
          preparing: counts.preparing,
          ready: counts.ready,
          completed: counts.completed,
          cancelled: counts.cancelled,
        }}
        labels={{
          all: "All",
          pending: ORDER_STATUS_LABELS.pending,
          preparing: ORDER_STATUS_LABELS.preparing,
          ready: ORDER_STATUS_LABELS.ready,
          completed: ORDER_STATUS_LABELS.completed,
          cancelled: ORDER_STATUS_LABELS.cancelled,
        }}
      />
      <Card>
        <CardContent className="p-0">
          <OrdersTable
            orders={list.orders}
            initialQuery={searchParams.q ?? ""}
            initialType={searchParams.type ?? "all"}
            initialPayment={searchParams.payment ?? "all"}
            total={list.total}
          />
          <PaginationControls
            page={list.page}
            totalPages={list.totalPages}
            total={list.total}
            pageSize={list.pageSize}
          />
        </CardContent>
      </Card>
    </div>
  );
}
