"use client";

import { BoxesIcon, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ProductForm } from "@/components/products/product-form";
import { ProductStockInForm } from "@/components/products/product-stock-in-form";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { deleteProduct } from "@/server/products";
import type { SerializedCategory, SerializedProduct } from "@/types";

export function ProductsTable({
  products,
  categories,
  defaultLowStockAlert,
}: {
  products: SerializedProduct[];
  categories: SerializedCategory[];
  defaultLowStockAlert: number;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function handleDelete(p: SerializedProduct) {
    if (!window.confirm("Delete this product?")) return;
    setPendingId(p.id);
    try {
      const result = await deleteProduct(p.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Deleted ${p.name}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    } finally {
      setPendingId(null);
    }
  }

  if (products.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
        No products match the current filters.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-center text-sm">
        <thead className="bg-slate-900 text-white">
          <tr>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Name
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Category
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Buying Price
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Unit Price
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Stocks (PCS)
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Stock (Bags)
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Stock (Kilos)
            </th>
            <th className="border border-slate-700 px-3 py-2 font-semibold">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((p, idx) => (
            <tr
              key={p.id}
              className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
            >
              <td className="border border-slate-300 px-3 py-2 text-left align-middle font-medium">
                {p.name}
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                {p.category}
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                {formatCurrency(p.cost)}
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                {formatCurrency(p.price)}
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                {p.stock}
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                0
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                0.00
              </td>
              <td className="border border-slate-300 px-3 py-2 align-middle">
                <div className="flex items-center justify-center gap-1">
                  <ProductForm
                    product={p}
                    categories={categories}
                    defaultLowStockAlert={defaultLowStockAlert}
                    trigger={
                      <Button
                        type="button"
                        size="sm"
                        className="bg-amber-500 text-white hover:bg-amber-600"
                        title="Edit"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    }
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="bg-red-600 text-white hover:bg-red-700"
                    title="Delete"
                    disabled={pendingId === p.id}
                    onClick={() => handleDelete(p)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <ProductStockInForm
                    productId={p.id}
                    productName={p.name}
                    trigger={
                      <Button
                        type="button"
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                        title="Stock In (PCS/BAGS/KILOS)"
                      >
                        <BoxesIcon className="h-4 w-4" />
                      </Button>
                    }
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
