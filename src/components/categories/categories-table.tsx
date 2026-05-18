"use client";

import { Pencil, Tags, Trash2 } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { CategoryForm } from "@/components/categories/category-form";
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
import { deleteCategory } from "@/server/categories";
import type { SerializedCategory } from "@/types";

export function CategoriesTable({
  categories,
}: {
  categories: SerializedCategory[];
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedCategory | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteCategory(pendingDelete.id);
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

  if (categories.length === 0) {
    return (
      <EmptyState
        icon={Tags}
        title="No categories yet"
        description="Create categories so products can be grouped and filtered."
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
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-medium text-slate-900">
                  {c.name}
                </TableCell>
                <TableCell className="text-sm text-slate-700">
                  {c.description || (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <RowActions>
                    <CategoryForm
                      category={c}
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
        title="Delete this category?"
        description={
          pendingDelete ? (
            <span>
              <strong className="text-slate-800">{pendingDelete.name}</strong>{" "}
              will be removed. Products using it will need to be reassigned.
            </span>
          ) : null
        }
        confirmLabel="Delete category"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}
