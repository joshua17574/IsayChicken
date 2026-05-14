"use client";

import { useState } from "react";
import { Eye, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { OrderDetailDrawer } from "@/components/orders/order-detail-drawer";
import {
  ORDER_TYPES,
  ORDER_TYPE_LABELS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  type OrderType,
  type PaymentMethod,
} from "@/lib/constants";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import type { SerializedOrder } from "@/types";

export function OrdersTable({ orders }: { orders: SerializedOrder[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<OrderType | "all">("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | "all">(
    "all",
  );

  function handleOpen(orderId: string) {
    setActiveId(orderId);
    setOpen(true);
  }

  const filtered = orders.filter((o) => {
    if (typeFilter !== "all" && o.orderType !== typeFilter) return false;
    if (paymentFilter !== "all" && o.paymentMethod !== paymentFilter)
      return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      if (
        !o.orderNumber.toLowerCase().includes(q) &&
        !(o.customerName ?? "").toLowerCase().includes(q) &&
        !(o.cashierName ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-5">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, cashier…"
            className="h-9 pl-9 text-sm"
          />
        </div>
        <Select
          value={typeFilter}
          onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}
        >
          <SelectTrigger className="h-9 w-[140px] text-xs">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {ORDER_TYPES.map((t) => (
              <SelectItem key={t} value={t}>
                {ORDER_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={paymentFilter}
          onValueChange={(v) => setPaymentFilter(v as typeof paymentFilter)}
        >
          <SelectTrigger className="h-9 w-[140px] text-xs">
            <SelectValue placeholder="All payments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All payments</SelectItem>
            {PAYMENT_METHODS.map((m) => (
              <SelectItem key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="ml-auto text-xs text-muted-foreground">
          Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of {orders.length}
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No orders match your filters"
          description="Try adjusting search or filter criteria."
          className="m-4"
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order #</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Cashier</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Time</TableHead>
              <TableHead className="text-right">View</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((o) => (
              <TableRow
                key={o.id}
                className={cn(
                  "cursor-pointer transition-colors hover:bg-brand-50/40 focus-within:bg-brand-50/60",
                )}
                tabIndex={0}
                onClick={() => handleOpen(o.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen(o.id);
                  }
                }}
              >
                <TableCell className="font-mono text-xs font-semibold text-slate-800">
                  {o.orderNumber}
                </TableCell>
                <TableCell className="text-sm">
                  {o.customerName || (
                    <span className="text-muted-foreground">Walk-in</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="muted">
                    {ORDER_TYPE_LABELS[o.orderType]}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">
                  {o.cashierName || "—"}
                </TableCell>
                <TableCell>
                  {o.paymentMethod ? (
                    <span className="text-sm">
                      {PAYMENT_METHOD_LABELS[o.paymentMethod]}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={o.status} />
                </TableCell>
                <TableCell className="text-right font-semibold text-slate-900">
                  {formatCurrency(o.total)}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {formatDate(o.createdAt)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1.5 px-2 text-xs text-brand-700 hover:bg-brand-50 hover:text-brand-800"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpen(o.id);
                    }}
                  >
                    <Eye className="h-3.5 w-3.5" /> View
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <OrderDetailDrawer
        orderId={activeId}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  );
}
