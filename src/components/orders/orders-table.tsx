"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { SerializedOrder } from "@/types";

export function OrdersTable({ orders }: { orders: SerializedOrder[] }) {
  if (orders.length === 0) {
    return (
      <div className="p-12 text-center text-sm text-muted-foreground">
        No orders match this filter.
      </div>
    );
  }
  return (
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
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((o) => (
          <TableRow
            key={o.id}
            className="cursor-pointer"
          >
            <TableCell className="font-mono text-xs">
              <Link href={`/orders/${o.id}`} className="hover:underline">
                {o.orderNumber}
              </Link>
            </TableCell>
            <TableCell>{o.customerName || "Walk-in"}</TableCell>
            <TableCell>
              <Badge variant="muted">{ORDER_TYPE_LABELS[o.orderType]}</Badge>
            </TableCell>
            <TableCell className="text-sm">{o.cashierName || "—"}</TableCell>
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
            <TableCell className="text-right font-semibold">
              {formatCurrency(o.total)}
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {formatDate(o.createdAt)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
