"use client";

import { Pencil, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { CustomerForm } from "@/components/customers/customer-form";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { RowActionButton, RowActions } from "@/components/ui/row-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { deleteCustomer } from "@/server/customers";
import type { SerializedCustomer } from "@/types";

export function CustomersTable({
  customers,
}: {
  customers: SerializedCustomer[];
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedCustomer | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteCustomer(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${pendingDelete.name}`);
      setPendingDelete(null);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  }

  if (customers.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No customers yet"
        description="Add a customer to start tracking orders and preferences."
        tone="brand"
      />
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-slate-200/80">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium text-slate-900">
                  {c.name}
                </TableCell>
                <TableCell className="text-sm text-slate-700">
                  {c.email || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-slate-700">
                  {c.phone || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="max-w-[280px] truncate text-sm text-slate-700">
                  {c.address || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge variant="muted" className="capitalize">
                    {c.type}
                  </Badge>
                </TableCell>
                <TableCell>
                  <RowActions>
                    <CustomerForm
                      customer={c}
                      trigger={
                        <RowActionButton
                          tone="edit"
                          label={`Edit ${c.name}`}
                          icon={<Pencil className="h-4 w-4" />}
                        />
                      }
                    />
                    <RowActionButton
                      tone="destructive"
                      label={`Delete ${c.name}`}
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() => setPendingDelete(c)}
                    />
                  </RowActions>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this customer?"
        description={
          pendingDelete ? (
            <span>
              <strong className="text-slate-800">{pendingDelete.name}</strong>{" "}
              will be permanently removed from your directory.
            </span>
          ) : null
        }
        confirmLabel="Delete customer"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}
