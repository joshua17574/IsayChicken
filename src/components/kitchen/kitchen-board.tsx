"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bike,
  ChefHat,
  Clock,
  Loader2,
  RefreshCcw,
  Sparkles,
  StickyNote,
  Store,
  ShoppingBag,
  Timer,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ORDER_TYPE_LABELS,
  type OrderStatus,
  type OrderType,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import { updateOrderStatus } from "@/server/orders";
import type { SerializedOrder } from "@/types";

function minutesAgo(now: number, date: string): number {
  return Math.max(0, Math.floor((now - new Date(date).getTime()) / 60000));
}

const TYPE_ICON: Record<OrderType, React.ComponentType<{ className?: string }>> = {
  "dine-in": Store,
  takeout: ShoppingBag,
  delivery: Bike,
};

const COLUMNS: {
  status: Exclude<OrderStatus, "completed" | "cancelled">;
  title: string;
  description: string;
  accent: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    status: "pending",
    title: "Pending",
    description: "Newly placed",
    accent: "from-amber-100 to-amber-50 text-amber-900",
    icon: Clock,
  },
  {
    status: "preparing",
    title: "Preparing",
    description: "On the grill",
    accent: "from-orange-100 to-orange-50 text-orange-900",
    icon: ChefHat,
  },
  {
    status: "ready",
    title: "Ready",
    description: "Hand off to customer",
    accent: "from-sky-100 to-sky-50 text-sky-900",
    icon: Sparkles,
  },
];

export function KitchenBoard({ orders }: { orders: SerializedOrder[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<number>(0);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    // Switch to client-side time only after mount so SSR text matches HTML.
    setMounted(true);
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 15000);
    const refresh = setInterval(() => {
      startTransition(() => router.refresh());
    }, 30000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [router]);

  async function advance(orderId: string, next: OrderStatus) {
    setPendingId(orderId);
    try {
      await updateOrderStatus(orderId, next);
      toast.success(`Order marked ${next}`);
      startTransition(() => router.refresh());
    } catch (err) {
      const message = err instanceof Error ? err.message : "Update failed";
      toast.error(message);
    } finally {
      setPendingId(null);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    startTransition(() => {
      router.refresh();
      setTimeout(() => setRefreshing(false), 400);
    });
  }

  const byStatus = new Map<OrderStatus, SerializedOrder[]>();
  for (const o of orders) {
    if (!byStatus.has(o.status)) byStatus.set(o.status, []);
    byStatus.get(o.status)!.push(o);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {COLUMNS.map((c) => (
            <Badge
              key={c.status}
              variant="muted"
              className="gap-1 border border-slate-200 bg-white px-2.5 py-1"
            >
              <c.icon className="h-3.5 w-3.5" />
              {c.title}
              <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-[10px] font-bold text-slate-700">
                {(byStatus.get(c.status) ?? []).length}
              </span>
            </Badge>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={refreshing}
        >
          <RefreshCcw
            className={cn("h-4 w-4", refreshing && "animate-spin")}
          />
          Refresh
        </Button>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title="Kitchen is all caught up"
          description="New orders will appear here automatically."
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const list = byStatus.get(col.status) ?? [];
            return (
              <div
                key={col.status}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div
                  className={cn(
                    "flex items-center justify-between rounded-xl bg-gradient-to-br px-3 py-2",
                    col.accent,
                  )}
                >
                  <div className="flex items-center gap-2">
                    <col.icon className="h-4 w-4" />
                    <p className="text-sm font-bold uppercase tracking-wider">
                      {col.title}
                    </p>
                  </div>
                  <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-bold">
                    {list.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {list.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-3 py-6 text-center text-xs text-muted-foreground">
                      {col.description}
                    </p>
                  ) : (
                    list.map((o) => {
                      const elapsed = mounted ? minutesAgo(now, o.createdAt) : 0;
                      const stale = elapsed >= 15;
                      const veryStale = elapsed >= 25;
                      const isPending = pendingId === o.id;
                      const TypeIcon = TYPE_ICON[o.orderType];
                      const next: OrderStatus =
                        o.status === "pending"
                          ? "preparing"
                          : o.status === "preparing"
                          ? "ready"
                          : "completed";
                      // 0..20 minute scale for progress bar fill
                      const elapsedPct = Math.min(100, (elapsed / 20) * 100);
                      const elapsedTone = veryStale
                        ? "bg-rose-500"
                        : stale
                        ? "bg-amber-500"
                        : "bg-brand-500";
                      return (
                        <Card
                          key={o.id}
                          className={cn(
                            "relative overflow-hidden border-2 transition-shadow",
                            veryStale
                              ? "border-rose-300 shadow-md shadow-rose-100 animate-pulse-ring"
                              : stale
                              ? "border-amber-300 shadow-amber-100"
                              : "border-slate-200 shadow-sm",
                          )}
                        >
                          <span
                            aria-hidden
                            className="absolute inset-x-0 top-0 h-1 bg-slate-100"
                          >
                            <span
                              className={cn(
                                "block h-full transition-all duration-500",
                                elapsedTone,
                              )}
                              style={{ width: `${elapsedPct}%` }}
                            />
                          </span>
                          <CardContent className="space-y-3 p-4 pt-5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                                  {o.orderNumber}
                                </p>
                                <p className="truncate text-base font-bold text-slate-900">
                                  {o.customerName || "Walk-in"}
                                </p>
                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  <Badge
                                    variant="muted"
                                    className="gap-1 border-slate-200 bg-white"
                                  >
                                    <TypeIcon className="h-3 w-3" />
                                    {ORDER_TYPE_LABELS[o.orderType]}
                                  </Badge>
                                  {o.tableNumber && (
                                    <Badge
                                      variant="secondary"
                                      className="bg-brand-50 text-brand-700"
                                    >
                                      Table {o.tableNumber}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                              <div
                                className={cn(
                                  "flex shrink-0 flex-col items-end gap-0.5 rounded-lg px-2.5 py-1.5 text-right",
                                  veryStale
                                    ? "bg-rose-100 text-rose-800"
                                    : stale
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-slate-100 text-slate-700",
                                )}
                                suppressHydrationWarning
                              >
                                <div className="flex items-center gap-1 text-sm font-bold" suppressHydrationWarning>
                                  <Clock className="h-3.5 w-3.5" />{" "}
                                  <span suppressHydrationWarning>{mounted ? `${elapsed}m` : "—"}</span>
                                </div>
                                {(stale || veryStale) && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider">
                                    {veryStale ? "Overdue" : "Hurry"}
                                  </span>
                                )}
                              </div>
                            </div>

                            <ul className="space-y-1.5 rounded-lg bg-slate-50/80 p-2.5 text-sm">
                              {o.items.map((it, i) => (
                                <li key={i}>
                                  <div className="flex items-baseline gap-2">
                                    <span className="flex h-6 min-w-[26px] items-center justify-center rounded-md bg-brand-600 px-1.5 text-xs font-bold text-white">
                                      {it.quantity}×
                                    </span>
                                    <span className="font-semibold text-slate-900">
                                      {it.name}
                                    </span>
                                  </div>
                                  {it.note && (
                                    <p className="ml-8 text-xs italic text-rose-700">
                                      ↳ {it.note}
                                    </p>
                                  )}
                                </li>
                              ))}
                            </ul>

                            {o.notes && (
                              <div className="flex items-start gap-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                                <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                <span>{o.notes}</span>
                              </div>
                            )}

                            <div className="flex flex-wrap gap-2 pt-1">
                              {o.status !== "ready" && (
                                <Button
                                  size="sm"
                                  variant="success"
                                  className="flex-1"
                                  onClick={() => advance(o.id, next)}
                                  disabled={isPending}
                                >
                                  {isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : next === "preparing" ? (
                                    <ChefHat className="h-4 w-4" />
                                  ) : (
                                    <Sparkles className="h-4 w-4" />
                                  )}
                                  {next === "preparing"
                                    ? "Start preparing"
                                    : "Mark ready"}
                                </Button>
                              )}
                              {o.status === "ready" && (
                                <Button
                                  size="sm"
                                  className="flex-1"
                                  onClick={() => advance(o.id, "completed")}
                                  disabled={isPending}
                                >
                                  {isPending ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Timer className="h-4 w-4" />
                                  )}
                                  Complete
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => advance(o.id, "cancelled")}
                                disabled={isPending}
                              >
                                Cancel
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
