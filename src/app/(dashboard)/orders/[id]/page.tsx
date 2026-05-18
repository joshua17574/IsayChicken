import { notFound, redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { PrintButton } from "@/components/orders/print-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { StatusActions } from "@/components/orders/status-actions";
import { TakePaymentButton } from "@/components/orders/take-payment-button";
import { PageHeader } from "@/components/layout/page-header";
import { Receipt } from "@/components/receipt";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getOrder } from "@/server/orders";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
  const { id } = await params;
  const [order, settings] = await Promise.all([
    getOrder(id),
    getSettings(),
  ]);
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Order details"
        title={`Order ${order.orderNumber}`}
        description={`Placed ${formatDate(order.createdAt)}${
          order.cashierName ? ` by ${order.cashierName}` : ""
        }`}
        actions={
          <div className="flex items-center gap-2">
            <OrderStatusBadge status={order.status} size="md" />
            <Badge variant="muted">
              {ORDER_TYPE_LABELS[order.orderType]}
            </Badge>
            <Badge
              variant={order.paymentStatus === "paid" ? "success" : "warning"}
            >
              {order.paymentStatus === "paid" ? "Paid" : "Unpaid"}
            </Badge>
          </div>
        }
      />
      

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <p className="font-medium">{item.name}</p>
                        {item.note && (
                          <p className="text-xs text-muted-foreground">
                            Note: {item.note}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(item.price)}
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(item.subtotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="space-y-1 border-t p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>{formatCurrency(order.subtotal)}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Discount</span>
                    <span>-{formatCurrency(order.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Tax ({order.taxPercent}%)
                  </span>
                  <span>{formatCurrency(order.tax)}</span>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-bold">
                  <span>Total</span>
                  <span className="text-brand-700">
                    {formatCurrency(order.total)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Update status</CardTitle>
            </CardHeader>
            <CardContent>
              <StatusActions id={order.id} current={order.status} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Customer & payment</CardTitle>
              {order.paymentStatus !== "paid" && order.status !== "cancelled" && (
                <TakePaymentButton orderId={order.id} total={order.total} />
              )}
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Row label="Customer" value={order.customerName || "Walk-in"} />
              {order.tableNumber && (
                <Row label="Table" value={order.tableNumber} />
              )}
              <Row label="Order type" value={ORDER_TYPE_LABELS[order.orderType]} />
              {order.paymentMethod && (
                <Row
                  label="Payment method"
                  value={PAYMENT_METHOD_LABELS[order.paymentMethod]}
                />
              )}
              {order.paymentMethod === "split" && order.splitPayments
                ? order.splitPayments.map((sp, i) => (
                    <Row
                      key={i}
                      label={`  · ${PAYMENT_METHOD_LABELS[sp.method]}`}
                      value={formatCurrency(sp.amount)}
                    />
                  ))
                : null}
              {order.amountReceived ? (
                <Row
                  label="Amount received"
                  value={formatCurrency(order.amountReceived)}
                />
              ) : null}
              {order.change ? (
                <Row label="Change" value={formatCurrency(order.change)} />
              ) : null}
              {order.notes && <Row label="Notes" value={order.notes} />}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Receipt</CardTitle>
              <PrintButton />
            </CardHeader>
            <CardContent>
              <Receipt order={order} settings={settings} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
