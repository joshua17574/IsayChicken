"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { createStandardPack, updateStandardPack } from "@/server/slicing";
import type { SerializedProduct, SerializedStandardPack } from "@/types";

const SIZE_TYPES = ["-", "OS1", "OS2", "OS3", "OS4"];

export function StandardPackForm({
  pack,
  products,
  trigger,
}: {
  pack?: SerializedStandardPack;
  products: SerializedProduct[];
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [wholeChickenId, setWholeChickenId] = useState<string>(
    pack?.wholeChickenId ?? "",
  );
  const [wholeChickenName, setWholeChickenName] = useState<string>(
    pack?.wholeChickenName ?? "",
  );
  const [productId, setProductId] = useState<string>(pack?.productId ?? "");
  const [productName, setProductName] = useState<string>(
    pack?.productName ?? "",
  );
  const [standardPacking, setStandardPacking] = useState<string>(
    pack ? String(pack.standardPacking) : "0",
  );
  const [standardSlice, setStandardSlice] = useState<string>(
    pack ? String(pack.standardSlice) : "0",
  );
  const [chickenSizeType, setChickenSizeType] = useState<string>(
    pack?.chickenSizeType ?? "-",
  );

  function selectWhole(id: string) {
    setWholeChickenId(id);
    const found = products.find((p) => p.id === id);
    if (found) setWholeChickenName(found.name);
  }

  function selectProduct(id: string) {
    setProductId(id);
    const found = products.find((p) => p.id === id);
    if (found) setProductName(found.name);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wholeChickenName.trim() || !productName.trim()) {
      toast.error("Whole chicken and product are required");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        wholeChickenId,
        wholeChickenName: wholeChickenName.trim(),
        productId,
        productName: productName.trim(),
        standardPacking: Number(standardPacking) || 0,
        standardSlice: Number(standardSlice) || 0,
        chickenSizeType: (chickenSizeType || "-").trim(),
      };
      const result = pack
        ? await updateStandardPack(pack.id, payload)
        : await createStandardPack(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(pack ? "Standard pack updated" : "Standard pack added");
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {pack ? "Edit Standard Pack" : "Add Standard Pack"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <Label className="text-xs">Whole Chicken</Label>
              {products.length > 0 ? (
                <select
                  value={wholeChickenId}
                  onChange={(e) => selectWhole(e.target.value)}
                  className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">-- Select --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <Input
                className="mt-2"
                value={wholeChickenName}
                onChange={(e) => {
                  setWholeChickenName(e.target.value);
                  setWholeChickenId("");
                }}
                placeholder="e.g. OS1"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Product</Label>
              {products.length > 0 ? (
                <select
                  value={productId}
                  onChange={(e) => selectProduct(e.target.value)}
                  className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">-- Select --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <Input
                className="mt-2"
                value={productName}
                onChange={(e) => {
                  setProductName(e.target.value);
                  setProductId("");
                }}
                placeholder="e.g. C10"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Standard Packing</Label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={standardPacking}
                onChange={(e) => setStandardPacking(e.target.value)}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Standard Slice</Label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={standardSlice}
                onChange={(e) => setStandardSlice(e.target.value)}
                required
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">Chicken Size Type</Label>
              <select
                value={chickenSizeType}
                onChange={(e) => setChickenSizeType(e.target.value)}
                className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {SIZE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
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
              {pack ? "Save changes" : "Add Standard Pack"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
