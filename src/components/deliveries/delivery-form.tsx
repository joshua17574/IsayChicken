"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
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
import { fromDecimalString, toDecimalString } from "@/lib/money";
import { createDelivery, updateDelivery } from "@/server/deliveries";
import type { SerializedDelivery, SerializedSupplier } from "@/types";

function isoToDateInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function todayIsoDate(): string {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function DeliveryForm({
  delivery,
  suppliers,
  trigger,
}: {
  delivery?: SerializedDelivery;
  suppliers: SerializedSupplier[];
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const initialSupplierId = useMemo(() => {
    if (delivery?.supplierId) return delivery.supplierId;
    const match = suppliers.find((s) => s.name === delivery?.supplierName);
    return match?.id ?? "";
  }, [delivery, suppliers]);

  const [supplierId, setSupplierId] = useState<string>(initialSupplierId);
  const [supplierName, setSupplierName] = useState<string>(
    delivery?.supplierName ?? "",
  );
  const [deliveryCode, setDeliveryCode] = useState<string>(
    delivery?.deliveryCode ?? "",
  );
  const [drNumber, setDrNumber] = useState<string>(delivery?.drNumber ?? "");
  const [receiptNumber, setReceiptNumber] = useState<string>(
    delivery?.receiptNumber ?? "",
  );
  const [totalBags, setTotalBags] = useState<string>(
    delivery ? String(delivery.totalBags) : "0",
  );
  const [totalKilos, setTotalKilos] = useState<string>(
    delivery ? String(delivery.totalKilos) : "0",
  );
  const [totalPieces, setTotalPieces] = useState<string>(
    delivery ? String(delivery.totalPieces) : "0",
  );
  const [totalAmount, setTotalAmount] = useState<string>(
    delivery ? toDecimalString(delivery.totalAmount) : "0.00",
  );
  const [deliveryDate, setDeliveryDate] = useState<string>(
    delivery ? isoToDateInput(delivery.deliveryDate) : todayIsoDate(),
  );
  const [remarks, setRemarks] = useState<string>(delivery?.remarks ?? "");

  function handleSupplierChange(value: string) {
    setSupplierId(value);
    const supplier = suppliers.find((s) => s.id === value);
    if (supplier) setSupplierName(supplier.name);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supplierName.trim()) {
      toast.error("Supplier is required");
      return;
    }
    if (!deliveryDate) {
      toast.error("Delivery date is required");
      return;
    }
    setLoading(true);
    try {
      const payload = {
        supplierId,
        supplierName: supplierName.trim(),
        deliveryCode: deliveryCode.trim(),
        drNumber: drNumber.trim(),
        receiptNumber: receiptNumber.trim(),
        totalBags: Number(totalBags) || 0,
        totalKilos: Number(totalKilos) || 0,
        totalPieces: Number(totalPieces) || 0,
        totalAmount: fromDecimalString(totalAmount || "0"),
        deliveryDate,
        remarks,
      };
      const result = delivery
        ? await updateDelivery(delivery.id, payload)
        : await createDelivery(payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(delivery ? "Delivery updated" : "Delivery added");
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
            {delivery ? "Edit Delivery" : "Add Delivery"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <Label className="text-xs">Supplier</Label>
              {suppliers.length > 0 ? (
                <select
                  value={supplierId}
                  onChange={(e) => handleSupplierChange(e.target.value)}
                  className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                >
                  <option value="">-- Select supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <Input
                className="mt-2"
                value={supplierName}
                onChange={(e) => {
                  setSupplierName(e.target.value);
                  setSupplierId("");
                }}
                placeholder="Supplier name"
                required
              />
            </div>
            <div>
              <Label className="text-xs">Delivery Date</Label>
              <Input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Delivery Code</Label>
              <Input
                value={deliveryCode}
                onChange={(e) => setDeliveryCode(e.target.value)}
                placeholder="e.g. 354"
              />
            </div>
            <div>
              <Label className="text-xs">DR Number</Label>
              <Input
                value={drNumber}
                onChange={(e) => setDrNumber(e.target.value)}
                placeholder="Delivery receipt number"
              />
            </div>
            <div>
              <Label className="text-xs">Receipt Number</Label>
              <Input
                value={receiptNumber}
                onChange={(e) => setReceiptNumber(e.target.value)}
                placeholder="e.g. 14341"
              />
            </div>
            <div>
              <Label className="text-xs">Total Bags</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={totalBags}
                onChange={(e) => setTotalBags(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Total Kilos</Label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={totalKilos}
                onChange={(e) => setTotalKilos(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Total Pieces</Label>
              <Input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={totalPieces}
                onChange={(e) => setTotalPieces(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">Total Amount</Label>
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
              />
            </div>
          </div>

          <div>
            <Label className="text-xs">Remarks</Label>
            <Textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. 1ST DROP"
            />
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
              {delivery ? "Save changes" : "Add Delivery"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
