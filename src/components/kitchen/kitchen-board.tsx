"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChefHat,
  Clock,
  RefreshCcw,
  Timer,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ORDER_TYPE_LABELS,
  type OrderStatus,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { updateOrderStatus } from "@/server/orders";
import type { SerializedOrder } from "@/types";

function minutesAgo(date: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60000));
}

export function KitchenBoard({ orders }: { orders: SerializedOrder[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 15000);
    const refresh = setInterval(() => {
      startTransition(() => router.refresh());
    }, 30000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [router]);
  // Force re-render via `now` so timers update
  void now;

  async function advance(orderId: string, next: OrderStatus) {
    try {
      await updateOrderStatus(orderId, next);
      toast.success(`Marked ${next}`);
      startTransition(() => router.refresh());
    } catch (err) {
      const message = err instanceof Error ? err.message : "Update failed";
      toast.error(message);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {orders.length} active order{orders.length === 1 ? "" : "s"} in the
          kitchen
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.refresh()}
        >
          <RefreshCcw className="h-4 w-4" /> Refresh
        </Button>
      </div>
      {orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 p-12 text-center">
            <ChefHat className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">
              No active orders. The kitchen is all caught up!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {orders.map((o) => {
            const elapsed = minutesAgo(o.createdAt);
            const stale = elapsed >= 15;
            const next: OrderStatus =
              o.status === "pending"
                ? "preparing"
                : o.status === "preparing"
                ? "ready"
                : "completed";
            return (
              <Card
                key={o.id}
                className={cn(
                  "border-2",
                  stale
                    ? "border-rose-300 shadow-rose-100"
                    : o.status === "ready"
                    ? "border-brand-300 shadow-brand-100"
                    : "border-amber-200 shadow-amber-100",
                )}
              >
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs text-muted-foreground">
                        {o.orderNumber}
                      </p>
                      <p className="text-lg font-bold">
                        {o.customerName || "Walk-in"}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <Badge variant="muted">
                          {ORDER_TYPE_LABELS[o.orderType]}
                        </Badge>
                        {o.tableNumber && (
                          <Badge variant="secondary">
                            Table {o.tableNumber}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div
                      className={cn(
                        "flex flex-col items-end gap-1 rounded-lg px-3 py-1 text-right",
                        stale
                          ? "bg-rose-100 text-rose-800"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <div className="flex items-center gap-1 text-sm font-bold">
                        <Clock className="h-3 w-3" /> {elapsed}m
                      </div>
                      {stale && (
                        <span className="text-[10px] font-semibold uppercase">
                          Overdue
                        </span>
                      )}
                    </div>
                  </div>
                  <ul className="space-y-1 text-sm">
                    {o.items.map((it, i) => (
                      <li key={i}>
                        <div className="flex items-baseline justify-between">
                          <span className="font-semibold">
                            {it.quantity}× {it.name}
                          </span>
                        </div>
                        {it.note && (
                          <p className="text-xs italic text-rose-700">
                            ↳ {it.note}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                  {o.notes && (
                    <div className="rounded-md bg-amber-50 px-2 py-1 text-xs">
                      <Timer className="mr-1 inline h-3 w-3" />
                      {o.notes}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {o.status !== "ready" && o.status !== "completed" && (
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => advance(o.id, next)}
                      >
                        Mark {next}
                      </Button>
                    )}
                    {o.status === "ready" && (
                      <Button
                        size="sm"
                        onClick={() => advance(o.id, "completed")}
                      >
                        Mark completed
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => advance(o.id, "cancelled")}
                    >
                      Cancel
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
