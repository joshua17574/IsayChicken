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
    category: product?.category ?? (categories[0]?.name ?? "Fried Chicken"),
    price: product ? toDecimalString(product.price) : "0.00",
    cost: product ? toDecimalString(product.cost) : "0.00",
    stock: product?.stock ?? 0,
    lowStockAlert: product?.lowStockAlert ?? defaultLowStockAlert,
    imageUrl: product?.imageUrl ?? "",
    available: product?.available ?? true,
    description: product?.description ?? "",
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...form,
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
