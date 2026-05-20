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
import { fromDecimalString, toDecimalString } from "@/lib/money";
import { createSliceRecord, updateSliceRecord } from "@/server/slicing";
import type { SerializedProduct, SerializedSliceRecord } from "@/types";

function isoToDatetimeLocal(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mi = String(date.getUTCMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

function nowDatetimeLocal(): string {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}

export function SliceForm({
  record,
  products,
  trigger,
  defaultOpen = false,
  onCloseAction,
}: {
  record?: SerializedSliceRecord;
  products: SerializedProduct[];
  trigger?: React.ReactNode;
  defaultOpen?: boolean;
  onCloseAction?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [loading, setLoading] = useState(false);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) onCloseAction?.();
  }

  const [mainProductId, setMainProductId] = useState<string>(
    record?.mainProductId ?? "",
  );
  const [mainProductName, setMainProductName] = useState<string>(
    record?.mainProductName ?? "",
  );
  const [slicedProductId, setSlicedProductId] = useState<string>(
    record?.slicedProductId ?? "",
  );
  const [slicedProductName, setSlicedProductName] = useState<string>(
    record?.slicedProductName ?? "",
  );
  const [quantityToSlice, setQuantityToSlice] = useState<string>(
    record ? String(record.quantityToSlice) : "0",
  );
  const [actualSlicedPcs, setActualSlicedPcs] = useState<string>(
    record ? String(record.actualSlicedPcs) : "0",
  );
  const [standardPacking, setStandardPacking] = useState<string>(
    record ? String(record.standardPacking) : "0",
  );
  const [actualPacks, setActualPacks] = useState<string>(
    record ? String(record.actualPacks) : "0",
  );
  const [variance, setVariance] = useState<string>(
    record ? String(record.variance) : "0",
  );
  const [kilos, setKilos] = useState<string>(
    record ? String(record.kilos) : "0",
  );
  const [bags, setBags] = useState<string>(
    record ? String(record.bags) : "0",
  );
  const [butal, setButal] = useState<string>(
    record ? String(record.butal) : "0",
  );
  const [slicingDate, setSlicingDate] = useState<string>(
    record ? isoToDatetimeLocal(record.slicingDate) : nowDatetimeLocal(),
  );
  const [productionNumber, setProductionNumber] = useState<string>(
    record?.productionNumber ?? "",
  );
  const [marinadeCost, setMarinadeCost] = useState<string>(
    record ? toDecimalString(record.marinadeCost) : "0.00",
  );
  const [packagingCost, setPackagingCost] = useState<string>(
    record ? toDecimalString(record.packagingCost) : "0.00",
  );
  const [laborCost, setLaborCost] = useState<string>(
    record ? toDecimalString(record.laborCost) : "0.00",
  );
  const [otherCost, setOtherCost] = useState<string>(
    record ? toDecimalString(record.otherCost) : "0.00",
  );

  function handleMainProduct(value: string) {
    setMainProductId(value);
    const found = products.find((p) => p.id === value);
    if (found) setMainProductName(found.name);
  }

  function handleSlicedProduct(value: string) {
    setSlicedProductId(value);
    const found = products.find((p) => p.id === value);
    if (found) setSlicedProductName(found.name);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mainProductName.trim() || !slicedProductName.trim()) {
      toast.error("Main and sliced product are required");
      return;
    }
    if (!slicingDate) {
      toast.error("Slicing date is required");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        mainProductId,
        mainProductName: mainProductName.trim(),
        slicedProductId,
        slicedProductName: slicedProductName.trim(),
        quantityToSlice: Number(quantityToSlice) || 0,
        actualSlicedPcs: Number(actualSlicedPcs) || 0,
        standardPacking: Number(standardPacking) || 0,
        actualPacks: Number(actualPacks) || 0,
        variance: Number(variance) || 0,
        kilos: Number(kilos) || 0,
        bags: Number(bags) || 0,
        butal: Number(butal) || 0,
        productionNumber: productionNumber.trim(),
        marinadeCost: fromDecimalString(marinadeCost || "0"),
        packagingCost: fromDecimalString(packagingCost || "0"),
        laborCost: fromDecimalString(laborCost || "0"),
        otherCost: fromDecimalString(otherCost || "0"),
        slicingDate,
      };
      const result = record
        ? await updateSliceRecord(record.id, payload)
        : await createSliceRecord(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(record ? "Slicing record updated" : "Slicing record added");
      handleOpenChange(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {record ? "Edit Slicing Record" : "Add New Slicing"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <Label className="text-xs">Main Product</Label>
              {products.length > 0 ? (
                <select
                  value={mainProductId}
                  onChange={(e) => handleMainProduct(e.target.value)}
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
                value={mainProductName}
                onChange={(e) => {
                  setMainProductName(e.target.value);
                  setMainProductId("");
                }}
                placeholder="e.g. OS1"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Sliced Product</Label>
              {products.length > 0 ? (
                <select
                  value={slicedProductId}
                  onChange={(e) => handleSlicedProduct(e.target.value)}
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
                value={slicedProductName}
                onChange={(e) => {
                  setSlicedProductName(e.target.value);
                  setSlicedProductId("");
                }}
                placeholder="e.g. C10"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Quantity to Slice</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={quantityToSlice}
                onChange={(e) => setQuantityToSlice(e.target.value)}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Actual Sliced PCS</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={actualSlicedPcs}
                onChange={(e) => setActualSlicedPcs(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Standard Packing</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={standardPacking}
                onChange={(e) => setStandardPacking(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Actual Packs</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={actualPacks}
                onChange={(e) => setActualPacks(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Variance</Label>
              <Input
                type="number"
                inputMode="numeric"
                step="1"
                value={variance}
                onChange={(e) => setVariance(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Butal</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={butal}
                onChange={(e) => setButal(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Kilos</Label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={kilos}
                onChange={(e) => setKilos(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Bags</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={bags}
                onChange={(e) => setBags(e.target.value)}
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">Slicing Date</Label>
              <Input
                type="datetime-local"
                value={slicingDate}
                onChange={(e) => setSlicingDate(e.target.value)}
                required
              />
            </div>
            <div className="md:col-span-2">
              <Label className="text-xs">Production Number</Label>
              <Input
                value={productionNumber}
                onChange={(e) => setProductionNumber(e.target.value)}
                placeholder="Leave blank to auto-generate (PROD-YYYYMMDD-NNNN)"
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Production costs
            </p>
            <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-4">
              <div>
                <Label className="text-xs">Marinade (₱)</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={marinadeCost}
                  onChange={(e) => setMarinadeCost(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">Packaging (₱)</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={packagingCost}
                  onChange={(e) => setPackagingCost(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">Labor (₱)</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={laborCost}
                  onChange={(e) => setLaborCost(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-xs">Other (₱)</Label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={otherCost}
                  onChange={(e) => setOtherCost(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {record ? "Save changes" : "Add Slicing"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
