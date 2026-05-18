"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  PRODUCT_TYPES,
  PRODUCT_TYPE_LABELS,
  PRODUCT_UNITS,
  PRODUCT_UNIT_LABELS,
  type ProductType,
  type ProductUnit,
} from "@/lib/constants";
import { fromDecimalString, toDecimalString } from "@/lib/money";
import { createProduct, updateProduct } from "@/server/products";
import type { SerializedCategory, SerializedProduct } from "@/types";

export function ProductForm({
  product,
  categories,
  trigger,
  defaultLowStockAlert = 10,
}: {
  product?: SerializedProduct;
  categories: SerializedCategory[];
  trigger: React.ReactNode;
  defaultLowStockAlert?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: product?.name ?? "",
    productCode: product?.productCode ?? "",
    category: product?.category ?? (categories[0]?.name ?? "Fried Chicken"),
    productType: (product?.productType ?? "finished") as ProductType,
    unit: (product?.unit ?? "piece") as ProductUnit,
    isRawMaterial: product?.isRawMaterial ?? false,
    isFinishedGood: product?.isFinishedGood ?? true,
    price: product ? toDecimalString(product.price) : "0.00",
    cost: product ? toDecimalString(product.cost) : "0.00",
    stock: product?.stock ?? 0,
    lowStockAlert: product?.lowStockAlert ?? defaultLowStockAlert,
    imageUrl: product?.imageUrl ?? "",
    available: product?.available ?? true,
    description: product?.description ?? "",
  });

  function handleProductTypeChange(value: ProductType) {
    setForm((prev) => ({
      ...prev,
      productType: value,
      isRawMaterial: value === "raw",
      isFinishedGood: value === "finished",
    }));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...form,
        productCode: form.productCode.trim(),
        price: fromDecimalString(form.price),
        cost: fromDecimalString(form.cost),
      };
      const result = product
        ? await updateProduct(product.id, payload)
        : await createProduct(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(product ? "Product updated" : "Product created");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {product ? "Edit product" : "Add new product"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label className="text-xs">Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Product Code</Label>
              <Input
                value={form.productCode}
                onChange={(e) =>
                  setForm({ ...form, productCode: e.target.value })
                }
                placeholder="e.g. C10, OS1, LECHON"
              />
            </div>
            <div>
              <Label className="text-xs">Category</Label>
              <Input
                list="categories"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
                required
              />
              <datalist id="categories">
                {categories.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <Label className="text-xs">Product Type</Label>
              <select
                value={form.productType}
                onChange={(e) =>
                  handleProductTypeChange(e.target.value as ProductType)
                }
                className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {PRODUCT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {PRODUCT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">Unit</Label>
              <select
                value={form.unit}
                onChange={(e) =>
                  setForm({ ...form, unit: e.target.value as ProductUnit })
                }
                className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {PRODUCT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {PRODUCT_UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">Image URL</Label>
              <Input
                value={form.imageUrl}
                onChange={(e) =>
                  setForm({ ...form, imageUrl: e.target.value })
                }
                placeholder="https://..."
              />
            </div>
            <div>
              <Label className="text-xs">Price (₱)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Cost (₱)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={form.cost}
                onChange={(e) => setForm({ ...form, cost: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Stock quantity</Label>
              <Input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) =>
                  setForm({ ...form, stock: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label className="text-xs">Low-stock alert</Label>
              <Input
                type="number"
                min="0"
                value={form.lowStockAlert}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lowStockAlert: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                rows={3}
              />
            </div>
            <div className="sm:col-span-2 flex items-center justify-between rounded-lg border bg-muted/40 p-3">
              <div>
                <p className="text-sm font-medium">Available for sale</p>
                <p className="text-xs text-muted-foreground">
                  Toggle off to hide from POS without deleting.
                </p>
              </div>
              <Switch
                checked={form.available}
                onCheckedChange={(v) => setForm({ ...form, available: v })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {product ? "Save changes" : "Create product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
