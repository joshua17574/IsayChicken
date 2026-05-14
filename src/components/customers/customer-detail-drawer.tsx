"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Loader2,
  MapPin,
  Phone,
  Receipt as ReceiptIcon,
  ShoppingBag,
  StickyNote,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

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
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { ORDER_TYPE_LABELS } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { listOrders } from "@/server/orders";
import type { SerializedCustomer, SerializedOrder } from "@/types";

export function CustomerDetailDrawer({
  customer,
  open,
  onOpenChange,
}: {
  customer: SerializedCustomer | null;
  open: boolean;
  onOpenChange: (next: boolean) => void;
}) {
  const [orders, setOrders] = useState<SerializedOrder[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!open || !customer) {
      setOrders([]);
      return;
    }
    setLoading(true);
    listOrders({ customerId: customer.id, limit: 8 })
      .then((items) => {
        if (!cancelled) setOrders(items);
      })
      .catch((err) => {
        const message = err instanceof Error ? err.message : "Failed to load orders";
        if (!cancelled) toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customer, open]);

  // Compute favorite items from order history
  const favorites = (() => {
    const counter: Record<string, { name: string; qty: number }> = {};
    for (const o of orders) {
      for (const it of o.items) {
        const key = String(it.productId);
        const cur = counter[key] ?? { name: it.name, qty: 0 };
        cur.qty += it.quantity;
        counter[key] = cur;
      }
    }
    return Object.values(counter)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 4);
  })();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full p-0 sm:max-w-md">
        <div className="flex h-full flex-col">
          <SheetHeader className="space-y-3 border-b bg-gradient-to-br from-brand-50/80 to-white px-6 py-5">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-lg font-bold text-white shadow-sm shadow-brand-600/20">
                {customer?.name?.[0]?.toUpperCase() ?? "?"}
              </span>
              <div className="min-w-0 flex-1">
                <SheetTitle className="truncate text-base font-bold">
                  {customer?.name ?? "Customer"}
                </SheetTitle>
                <SheetDescription className="text-xs">
                  Member since{" "}
                  {customer ? formatDate(customer.createdAt) : "—"}
                </SheetDescription>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Orders
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {customer?.totalOrders ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Lifetime value
                </p>
                <p className="text-lg font-bold text-brand-700">
                  {customer ? formatCurrency(customer.totalSpent) : "—"}
                </p>
              </div>
            </div>
          </SheetHeader>

          {!customer ? (
            <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
              Customer not found.
            </div>
          ) : (
            <ScrollArea className="flex-1">
              <div className="space-y-5 px-6 py-5">
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 text-sm">
                  {customer.phone ? (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-brand-600" />
                      <span className="font-medium text-slate-900">
                        {customer.phone}
                      </span>
                    </div>
                  ) : null}
                  {customer.address ? (
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 text-brand-600" />
                      <span className="text-slate-700">{customer.address}</span>
                    </div>
                  ) : null}
                  {customer.notes ? (
                    <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
                      <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{customer.notes}</span>
                    </div>
                  ) : null}
                  {!customer.phone && !customer.address && !customer.notes ? (
                    <p className="text-xs text-muted-foreground">
                      No contact details on file.
                    </p>
                  ) : null}
                </div>

                {favorites.length > 0 && (
                  <div className="space-y-2">
                    <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <Wallet className="h-3.5 w-3.5" /> Favourite items
                    </p>
                    <ul className="space-y-1.5">
                      {favorites.map((f, i) => (
                        <li
                          key={i}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          <span className="font-medium text-slate-900">
                            {f.name}
                          </span>
                          <Badge variant="muted">×{f.qty}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <ShoppingBag className="h-3.5 w-3.5" /> Recent orders
                  </p>
                  {loading ? (
                    <div className="flex items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-muted-foreground">
                      <ReceiptIcon className="mx-auto mb-2 h-5 w-5 opacity-50" />
                      No orders yet for this customer.
                    </div>
                  ) : (
                    <ul className="space-y-1.5">
                      {orders.map((o) => (
                        <li key={o.id}>
                          <Link
                            href={`/orders/${o.id}`}
                            className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[10px] font-semibold text-slate-700">
                                  {o.orderNumber}
                                </span>
                                <Badge variant="muted" className="text-[9px]">
                                  {ORDER_TYPE_LABELS[o.orderType]}
                                </Badge>
                              </div>
                              <p className="mt-0.5 text-[11px] text-muted-foreground">
                                {formatDate(o.createdAt)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 text-right">
                              <OrderStatusBadge status={o.status} />
                              <span className="text-sm font-bold text-slate-900">
                                {formatCurrency(o.total)}
                              </span>
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}

          {customer && (
            <div className="border-t bg-white px-6 py-3">
              <Button asChild variant="outline" className="w-full">
                <Link href={`/orders?q=${encodeURIComponent(customer.name)}`}>
                  <ExternalLink className="h-4 w-4" /> View all orders
                </Link>
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
