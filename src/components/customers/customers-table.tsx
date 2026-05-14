"use client";

import { useState } from "react";
import { Eye, Pencil, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CustomerDetailDrawer } from "@/components/customers/customer-detail-drawer";
import { CustomerForm } from "@/components/customers/customer-form";
import { DeleteCustomerButton } from "@/components/customers/delete-customer-button";
import { cn, formatCurrency, formatShortDate } from "@/lib/utils";
import type { SerializedCustomer } from "@/types";

export function CustomersTable({
  customers,
  query,
}: {
  customers: SerializedCustomer[];
  query: string;
}) {
  const [active, setActive] = useState<SerializedCustomer | null>(null);
  const [open, setOpen] = useState(false);

  function handleOpen(c: SerializedCustomer) {
    setActive(c);
    setOpen(true);
  }

  if (customers.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title={query ? "No matches" : "No customers yet"}
        description={
          query ? `No customers match "${query}".` : "Add one to get started."
        }
        className="m-6"
      />
    );
  }
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Phone</TableHead>
            <TableHead>Address</TableHead>
            <TableHead className="text-right">Orders</TableHead>
            <TableHead className="text-right">Total spent</TableHead>
            <TableHead>Added</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {customers.map((c) => {
            const initials = c.name
              .split(" ")
              .map((s) => s[0])
              .filter(Boolean)
              .slice(0, 2)
              .join("")
              .toUpperCase();
            return (
              <TableRow
                key={c.id}
                className={cn(
                  "cursor-pointer transition-colors hover:bg-brand-50/40 focus-within:bg-brand-50/60",
                )}
                tabIndex={0}
                onClick={() => handleOpen(c)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen(c);
                  }
                }}
              >
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                      {initials || "?"}
                    </span>
                    <span>{c.name}</span>
                  </div>
                </TableCell>
                <TableCell className="text-sm">{c.phone || "—"}</TableCell>
                <TableCell className="max-w-[260px] truncate text-xs text-muted-foreground">
                  {c.address || "—"}
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant="muted">{c.totalOrders}</Badge>
                </TableCell>
                <TableCell className="text-right font-semibold text-slate-900">
                  {formatCurrency(c.totalSpent)}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {formatShortDate(c.createdAt)}
                </TableCell>
                <TableCell>
                  <div
                    className="flex justify-end gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 px-2 text-xs text-brand-700 hover:bg-brand-50 hover:text-brand-800"
                      onClick={() => handleOpen(c)}
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </Button>
                    <CustomerForm
                      customer={c}
                      trigger={
                        <Button variant="ghost" size="sm">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    />
                    <DeleteCustomerButton id={c.id} name={c.name} />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <CustomerDetailDrawer
        customer={active}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
