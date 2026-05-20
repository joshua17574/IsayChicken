"use client";

import { Pencil, PlusCircle, ShoppingBasket, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { BodegaAddStockForm } from "@/components/products/bodega-add-stock-form";
import { ProductForm } from "@/components/products/product-form";
import type { ProductType } from "@/lib/constants";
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
import { cn, formatCurrency } from "@/lib/utils";
import { deleteProduct } from "@/server/products";
import type { SerializedCategory, SerializedProduct } from "@/types";

const BODEGA_TYPES: ProductType[] = ["raw", "supply"];

export function BodegaProductsTable({
  products,
  categories,
  defaultLowStockAlert,
}: {
  products: SerializedProduct[];
  categories: SerializedCategory[];
  defaultLowStockAlert: number;
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedProduct | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteProduct(pendingDelete.id);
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

  if (products.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBasket}
        title="No bodega products match your filters"
        description="Try clearing filters or add a new bodega product."
        tone="brand"
      />
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-slate-200/80">
        <div className="max-h-[600px] overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product Name</TableHead>
                <TableHead className="text-right">Stock QTY</TableHead>
                <TableHead className="text-right">Buying</TableHead>
                <TableHead className="text-right">Selling</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => {
                const low = p.stock <= defaultLowStockAlert;
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium text-slate-900">
                      {p.name}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        low ? "font-bold text-rose-600" : "text-slate-700",
                      )}
                    >
                      {p.stock}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-slate-700">
                      {formatCurrency(p.cost)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrency(p.price)}
                    </TableCell>
                    <TableCell>
                      <RowActions>
                        <BodegaAddStockForm
                          productId={p.id}
                          productName={p.name}
                          trigger={
                            <RowActionButton
                              tone="success"
                              label={`Add stock to ${p.name}`}
                              icon={<PlusCircle className="h-4 w-4" />}
                            />
                          }
                        />
                        <ProductForm
                          product={p}
                          categories={categories}
                          defaultLowStockAlert={defaultLowStockAlert}
                          allowedProductTypes={BODEGA_TYPES}
                          trigger={
                            <RowActionButton
                              tone="edit"
                              label={`Edit ${p.name}`}
                              icon={<Pencil className="h-4 w-4" />}
                            />
                          }
                        />
                        <RowActionButton
                          tone="destructive"
                          label={`Delete ${p.name}`}
                          icon={<Trash2 className="h-4 w-4" />}
                          onClick={() => setPendingDelete(p)}
                        />
                      </RowActions>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this bodega product?"
        description={
          pendingDelete ? (
            <span>
              <strong className="text-slate-800">{pendingDelete.name}</strong>{" "}
              will be permanently removed from your catalog.
            </span>
          ) : null
        }
        confirmLabel="Delete product"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </>
  );
}
