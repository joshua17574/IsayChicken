"use client";

import { Pencil, Trash2, Truck } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { SupplierForm } from "@/components/suppliers/supplier-form";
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
import { deleteSupplier } from "@/server/suppliers";
import type { SerializedSupplier } from "@/types";

export function SuppliersTable({
  suppliers,
}: {
  suppliers: SerializedSupplier[];
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedSupplier | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteSupplier(pendingDelete.id);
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

  if (suppliers.length === 0) {
    return (
      <EmptyState
        icon={Truck}
        title="No suppliers yet"
        description="Add suppliers so you can record deliveries and purchases."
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
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium text-slate-900">
                  {s.name}
                </TableCell>
                <TableCell className="text-sm text-slate-700">
                  {s.email || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-slate-700">
                  {s.phone || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="max-w-[280px] truncate text-sm text-slate-700">
                  {s.address || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <RowActions>
                    <SupplierForm
                      supplier={s}
                      trigger={
                        <RowActionButton
                          tone="edit"
                          label={`Edit ${s.name}`}
                          icon={<Pencil className="h-4 w-4" />}
                        />
                      }
                    />
                    <RowActionButton
                      tone="destructive"
                      label={`Delete ${s.name}`}
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() => setPendingDelete(s)}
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
        title="Delete this supplier?"
        description={
          pendingDelete ? (
            <span>
              <strong className="text-slate-800">{pendingDelete.name}</strong>{" "}
              will be removed from your directory.
            </span>
          ) : null
        }
        confirmLabel="Delete supplier"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}
