"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BoxesIcon, Loader2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { stockInProduct } from "@/server/products";

export function ProductStockInForm({
  productId,
  productName,
  trigger,
}: {
  productId: string;
  productName: string;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ pcs: 0, bags: 0, kilos: 0, remarks: "" });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await stockInProduct({
        productId,
        pcs: form.pcs,
        bags: form.bags,
        kilos: form.kilos,
        remarks: form.remarks,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Stock added to ${productName}`);
      setOpen(false);
      setForm({ pcs: 0, bags: 0, kilos: 0, remarks: "" });
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Stock-in failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button
            type="button"
            size="sm"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
            title="Stock In (PCS/BAGS/KILOS)"
          >
            <BoxesIcon className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Product Stock In</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <p className="text-sm font-semibold">{productName}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label className="text-xs">Heads / PCS</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={form.pcs}
                onChange={(e) =>
                  setForm({ ...form, pcs: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label className="text-xs">Bags</Label>
              <Input
                type="number"
                min="0"
                step="1"
                value={form.bags}
                onChange={(e) =>
                  setForm({ ...form, bags: Number(e.target.value) })
                }
              />
            </div>
            <div>
              <Label className="text-xs">Kilos</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.kilos}
                onChange={(e) =>
                  setForm({ ...form, kilos: Number(e.target.value) })
                }
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Remarks (optional)</Label>
            <Textarea
              value={form.remarks}
              onChange={(e) => setForm({ ...form, remarks: e.target.value })}
              rows={2}
              placeholder="e.g., Delivery ID 267"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Leave any field at 0 to skip increasing that unit.
            </p>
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
              Add Stock
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
