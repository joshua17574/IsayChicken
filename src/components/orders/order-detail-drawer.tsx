"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Banknote,
  Bike,
  ChefHat,
  ClipboardList,
  CreditCard,
  ExternalLink,
  Loader2,
  Printer,
  Receipt as ReceiptIcon,
  ShoppingBag,
  Smartphone,
  Store,
  User as UserIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderStatus,
  type OrderType,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { getOrder, updateOrderStatus } from "@/server/orders";
import type { SerializedOrder } from "@/types";

const TYPE_ICON: Record<
  OrderType,
  React.ComponentType<{ className?: string }>
> = {
  "dine-in": Store,
  takeout: ShoppingBag,
  delivery: Bike,
};

const PAYMENT_ICON: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  cash: Banknote,
  gcash: Smartphone,
  card: CreditCard,
  split: ReceiptIcon,
};

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  pending: "preparing",
  preparing: "ready",
  ready: "completed",
};

const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  pending: "Start preparing",
  preparing: "Mark ready",
  ready: "Complete order",
};

export function OrderDetailDrawer({
  orderId,
  open,
  onOpenChange,
}: {
  orderId: string | null;
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const router = useRouter();
  const [order, setOrder] = useState<SerializedOrder | null>(null);
  const [advancing, setAdvancing] = useState(false);
  // Loading is derived: while the drawer is open with an orderId but we
  // haven't loaded the corresponding order yet, we're loading. This avoids
  // synchronously calling setLoading(true) from the effect body.
  const loading = open && !!orderId && order?.id !== orderId;

  useEffect(() => {
    if (!open || !orderId) return;
    let cancelled = false;
    getOrder(orderId)
      .then((o) => {
        if (!cancelled) setOrder(o);
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : "Failed to load order";
        if (!cancelled) toast.error(message);
      });
    // Reset state on cleanup (drawer close / different order) so the next open
    // doesn't briefly flash stale data while the new order is loading.
    return () => {
      cancelled = true;
      setOrder(null);
    };
  }, [orderId, open]);

  async function advance(next: OrderStatus) {
    if (!order) return;
    setAdvancing(true);
    try {
      const result = await updateOrderStatus(order.id, next);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setOrder(result.data);
      toast.success(`Order marked ${next}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Update failed";
      toast.error(message);
    } finally {
      setAdvancing(false);
    }
  }

  const TypeIcon = order ? TYPE_ICON[order.orderType] : Store;
  const PaymentIcon = order?.paymentMethod
    ? PAYMENT_ICON[order.paymentMethod]
    : null;
  const nextStatus = order ? NEXT_STATUS[order.status] : undefined;
  const nextLabel = order ? NEXT_LABEL[order.status] : undefined;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full p-0 sm:max-w-lg"
      >
        <div className="flex h-full flex-col">
          <SheetHeader className="space-y-2 border-b bg-gradient-to-br from-brand-50/80 to-white px-6 py-5">
            <div className="flex items-center justify-between gap-3">
              <SheetTitle className="flex items-center gap-2 text-base font-bold">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm shadow-brand-600/20">
                  <ReceiptIcon className="h-4 w-4" />
                </span>
                <span className="font-mono text-sm tracking-tight">
                  {order?.orderNumber ?? "Order details"}
                </span>
              </SheetTitle>
              {order && <OrderStatusBadge status={order.status} size="md" />}
            </div>
            <SheetDescription className="text-xs text-muted-foreground">
              {order
                ? `Placed ${formatDate(order.createdAt)}${
                    order.cashierName ? ` · by ${order.cashierName}` : ""
                  }`
                : "Loading order details…"}
            </SheetDescription>
          </SheetHeader>

          {loading && !order ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : !order ? (
            <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
              Order not found.
            </div>
          ) : (
            <>
              <ScrollArea className="flex-1">
                <div className="space-y-5 px-6 py-5">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Order type
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                        <TypeIcon className="h-4 w-4 text-brand-600" />
                        {ORDER_TYPE_LABELS[order.orderType]}
                      </div>
                      {order.tableNumber && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Table {order.tableNumber}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Customer
                      </p>
                      <div className="mt-1 flex items-center gap-2 font-semibold text-slate-900">
                        <UserIcon className="h-4 w-4 text-brand-600" />
                        {order.customerName || "Walk-in"}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white">
                    <p className="flex items-center justify-between px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <span>Items</span>
                      <span>
                        {order.items.reduce((s, it) => s + it.quantity, 0)} qty
                      </span>
                    </p>
                    <Separator />
                    <ul className="divide-y">
                      {order.items.map((it, i) => (
                        <li key={i} className="flex gap-3 px-4 py-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-base">
                            🍗
                          </span>
                          <div className="flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-900">
                                {it.name}
                              </p>
                              <p className="text-sm font-bold text-slate-900">
                                {formatCurrency(it.subtotal)}
                              </p>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                              <span>
                                {it.quantity} × {formatCurrency(it.price)}
                                {it.discount > 0 && (
                                  <>
                                    {" "}
                                    · disc {formatCurrency(it.discount)}
                                  </>
                                )}
                              </span>
                            </div>
                            {it.note && (
                              <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900">
                                📝 {it.note}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                    <SummaryRow
                      label="Subtotal"
                      value={formatCurrency(order.subtotal)}
                    />
                    {order.discount > 0 && (
                      <SummaryRow
                        label="Discount"
                        value={`-${formatCurrency(order.discount)}`}
                      />
                    )}
                    <SummaryRow
                      label={`Tax (${order.taxPercent}%)`}
                      value={formatCurrency(order.tax)}
                    />
                    <Separator className="my-2" />
                    <div className="flex items-center justify-between text-base font-bold">
                      <span>Total</span>
                      <span className="text-brand-700">
                        {formatCurrency(order.total)}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Payment
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {PaymentIcon && (
                          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                            <PaymentIcon className="h-4 w-4" />
                          </span>
                        )}
                        <div>
                          <p className="font-semibold text-slate-900">
                            {order.paymentMethod
                              ? PAYMENT_METHOD_LABELS[order.paymentMethod]
                              : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {order.paymentStatus === "paid"
                              ? "Paid in full"
                              : "Awaiting payment"}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          order.paymentStatus === "paid"
                            ? "success"
                            : "warning"
                        }
                      >
                        {order.paymentStatus === "paid" ? "Paid" : "Unpaid"}
                      </Badge>
                    </div>
                    {order.amountReceived != null && order.paymentMethod === "cash" && (
                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                        <div>
                          <p className="text-muted-foreground">Received</p>
                          <p className="font-semibold text-slate-900">
                            {formatCurrency(order.amountReceived)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Change</p>
                          <p className="font-semibold text-slate-900">
                            {formatCurrency(order.change ?? 0)}
                          </p>
                        </div>
                      </div>
                    )}
                    {order.splitPayments && order.splitPayments.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {order.splitPayments.map((sp, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                          >
                            <span className="font-medium text-slate-700">
                              {PAYMENT_METHOD_LABELS[sp.method]}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatCurrency(sp.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {order.notes && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                        Order notes
                      </p>
                      <p className="mt-1 text-amber-900">{order.notes}</p>
                    </div>
                  )}
                </div>
              </ScrollArea>

              <div className="space-y-2 border-t bg-white px-6 py-4">
                {nextStatus && nextLabel && (
                  <Button
                    size="lg"
                    variant="success"
                    className="w-full"
                    disabled={advancing}
                    onClick={() => advance(nextStatus)}
                  >
                    {advancing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ChefHat className="h-4 w-4" />
                    )}
                    {nextLabel}
                  </Button>
                )}
                <div className="flex gap-2">
                  <Button asChild variant="outline" className="flex-1">
                    <Link href={`/orders/${order.id}`}>
                      <ExternalLink className="h-4 w-4" /> Full page
                    </Link>
                  </Button>
                  <Button asChild variant="outline" className="flex-1">
                    <Link href={`/orders/${order.id}#receipt`} target="_blank">
                      <Printer className="h-4 w-4" /> Print receipt
                    </Link>
                  </Button>
                </div>
                {order.status !== "completed" &&
                  order.status !== "cancelled" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      disabled={advancing}
                      onClick={() => advance("cancelled")}
                    >
                      <ClipboardList className="h-4 w-4" /> Cancel order
                    </Button>
                  )}
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-slate-900">{value}</span>
    </div>
  );
}
