"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  PRODUCT_UNITS,
  PRODUCT_UNIT_LABELS,
  PURCHASE_DESTINATIONS,
  PURCHASE_DESTINATION_LABELS,
  PURCHASE_STATUSES,
  PURCHASE_STATUS_LABELS,
  type ProductUnit,
  type PurchaseDestination,
  type PurchaseStatus,
} from "@/lib/constants";
import { add, fromDecimalString, mul, toDecimalString } from "@/lib/money";
import { formatCurrency } from "@/lib/utils";
import {
  createPurchaseBatch,
  updatePurchaseBatch,
} from "@/server/purchases";
import type { SerializedPurchaseBatch, SerializedSupplier } from "@/types";

type LineItem = {
  name: string;
  productCode: string;
  unit: ProductUnit;
  destination: PurchaseDestination;
  quantity: string;
  unitPrice: string;
};

function emptyLine(): LineItem {
  return {
    name: "",
    productCode: "",
    unit: "piece",
    destination: "bodega",
    quantity: "1",
    unitPrice: "0",
  };
}

function moneyInputOrZero(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return fromDecimalString("0");
  try {
    return fromDecimalString(trimmed);
  } catch {
    return fromDecimalString("0");
  }
}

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

export function PurchaseForm({
  batch,
  suppliers = [],
  trigger,
}: {
  batch?: SerializedPurchaseBatch;
  suppliers?: SerializedSupplier[];
  trigger: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState<string>(
    batch ? isoToDateInput(batch.date) : todayIsoDate(),
  );
  const notes = batch?.notes ?? "";
  const [supplierId, setSupplierId] = useState<string>(batch?.supplierId ?? "");
  const [supplierName, setSupplierName] = useState<string>(
    batch?.supplierName ?? "",
  );
  const [drNumber, setDrNumber] = useState<string>(batch?.drNumber ?? "");
  const [deliveryCode, setDeliveryCode] = useState<string>(
    batch?.deliveryCode ?? "",
  );
  const [receiptNumber, setReceiptNumber] = useState<string>(
    batch?.receiptNumber ?? "",
  );
  const [totalBags, setTotalBags] = useState<string>(
    batch ? String(batch.totalBags ?? 0) : "0",
  );
  const [totalKilos, setTotalKilos] = useState<string>(
    batch ? String(batch.totalKilos ?? 0) : "0",
  );
  const [totalPieces, setTotalPieces] = useState<string>(
    batch ? String(batch.totalPieces ?? 0) : "0",
  );
  const [remarks, setRemarks] = useState<string>(batch?.remarks ?? "");
  const [status, setStatus] = useState<PurchaseStatus>(
    (batch?.status ?? "draft") as PurchaseStatus,
  );
  const [items, setItems] = useState<LineItem[]>(
    batch && batch.items.length > 0
      ? batch.items.map((it) => ({
          name: it.name,
          productCode: it.productCode ?? "",
          unit: (it.unit ?? "piece") as ProductUnit,
          destination: (it.destination ?? "bodega") as PurchaseDestination,
          quantity: String(it.orderedQuantity ?? it.quantity ?? 0),
          unitPrice: toDecimalString(it.unitCost ?? it.unitPrice ?? 0),
        }))
      : [emptyLine()],
  );

  function handleSupplierChange(value: string) {
    setSupplierId(value);
    const supplier = suppliers.find((s) => s.id === value);
    if (supplier) setSupplierName(supplier.name);
  }

  const totals = useMemo(() => {
    const subtotals = items.map((item) =>
      mul(moneyInputOrZero(item.unitPrice), Number(item.quantity) || 0),
    );
    return {
      totalAmount: add(...subtotals),
    };
  }, [items]);

  function updateItem(index: number, patch: Partial<LineItem>) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function addItem() {
    setItems((prev) => [...prev, emptyLine()]);
  }

  function removeItem(index: number) {
    setItems((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!date) {
      toast.error("Date is required");
      return;
    }
    const payloadItems = items
      .map((item) => ({
        name: item.name.trim(),
        productCode: item.productCode.trim(),
        unit: item.unit,
        destination: item.destination,
        orderedQuantity: Number(item.quantity) || 0,
        unitCost: fromDecimalString(item.unitPrice || "0"),
      }))
      .filter((item) => item.name && item.orderedQuantity > 0);
    if (payloadItems.length === 0) {
      toast.error("Add at least one item with a name and quantity");
      return;
    }
    setLoading(true);
    try {
      const basePayload = {
        date,
        items: payloadItems,
        notes,
        supplierId,
        supplierName: supplierName.trim(),
        drNumber: drNumber.trim(),
        deliveryCode: deliveryCode.trim(),
        receiptNumber: receiptNumber.trim(),
        totalBags: Number(totalBags) || 0,
        totalKilos: Number(totalKilos) || 0,
        totalPieces: Number(totalPieces) || 0,
        remarks,
        status,
      };
      const result = batch
        ? await updatePurchaseBatch(batch.id, basePayload)
        : await createPurchaseBatch(basePayload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(batch ? "Purchase batch updated" : "Purchase batch added");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Save failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  const lineCount = items.filter((item) => item.name.trim().length > 0).length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {batch ? "Edit Purchase Batch" : "Add Purchase Batch"}
          </DialogTitle>
          <DialogDescription>
            {batch
              ? "Update the supplier, items, or status for this purchase batch."
              : "Record items ordered from a supplier. You can mark the batch as received later."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Batch details
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="purchase-date">Date</Label>
                <Input
                  id="purchase-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="purchase-status">Status</Label>
                <select
                  id="purchase-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors hover:border-slate-300 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                >
                  {PURCHASE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {PURCHASE_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="purchase-supplier-name">Supplier</Label>
                {suppliers.length > 0 ? (
                  <select
                    id="purchase-supplier-name"
                    value={supplierId}
                    onChange={(e) => handleSupplierChange(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors hover:border-slate-300 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                  >
                    <option value="">— Choose a supplier —</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    id="purchase-supplier-name"
                    value={supplierName}
                    onChange={(e) => {
                      setSupplierName(e.target.value);
                      setSupplierId("");
                    }}
                    placeholder="Supplier name"
                  />
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="purchase-dr">DR Number</Label>
                <Input
                  id="purchase-dr"
                  value={drNumber}
                  onChange={(e) => setDrNumber(e.target.value)}
                  placeholder="Delivery receipt number"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="purchase-delivery-code">Delivery Code</Label>
                <Input
                  id="purchase-delivery-code"
                  value={deliveryCode}
                  onChange={(e) => setDeliveryCode(e.target.value)}
                  placeholder="e.g. 354"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="purchase-receipt">Receipt Number</Label>
                <Input
                  id="purchase-receipt"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  placeholder="e.g. 14341"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="purchase-total-bags">Total Bags</Label>
                <Input
                  id="purchase-total-bags"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={totalBags}
                  onChange={(e) => setTotalBags(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="purchase-total-kilos">Total Kilos</Label>
                <Input
                  id="purchase-total-kilos"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={totalKilos}
                  onChange={(e) => setTotalKilos(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="purchase-total-pieces">Total Pieces</Label>
                <Input
                  id="purchase-total-pieces"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={totalPieces}
                  onChange={(e) => setTotalPieces(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="purchase-remarks">Remarks</Label>
                <Textarea
                  id="purchase-remarks"
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="e.g. 1ST DROP"
                />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Items
                </h3>
                <p className="text-xs text-muted-foreground">
                  {lineCount > 0
                    ? `${lineCount} item${lineCount === 1 ? "" : "s"} ready to save`
                    : "Add at least one item with a name and quantity"}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="soft"
                onClick={addItem}
              >
                <Plus className="h-4 w-4" /> Add item
              </Button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => {
                const qty = Number(item.quantity) || 0;
                const price = moneyInputOrZero(item.unitPrice);
                const subtotal = mul(price, qty);
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-50 px-1.5 text-xs font-semibold text-brand-700 ring-1 ring-brand-100">
                          {idx + 1}
                        </span>
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Item {idx + 1}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="hidden flex-col items-end leading-tight sm:flex">
                          <span className="text-[10px] uppercase tracking-wide text-slate-400">
                            Subtotal
                          </span>
                          <span className="text-sm font-semibold tabular-nums text-slate-900">
                            {formatCurrency(subtotal)}
                          </span>
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={items.length <= 1}
                          onClick={() => removeItem(idx)}
                          title="Remove item"
                          aria-label={`Remove item ${idx + 1}`}
                          className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-12">
                      <div className="space-y-1.5 col-span-2 sm:col-span-6">
                        <Label
                          htmlFor={`purchase-item-name-${idx}`}
                          className="text-xs"
                        >
                          Item name
                        </Label>
                        <Input
                          id={`purchase-item-name-${idx}`}
                          value={item.name}
                          onChange={(e) =>
                            updateItem(idx, { name: e.target.value })
                          }
                          placeholder="Item name"
                          required
                        />
                      </div>
                      <div className="space-y-1.5 col-span-1 sm:col-span-3">
                        <Label
                          htmlFor={`purchase-item-code-${idx}`}
                          className="text-xs"
                        >
                          Code
                        </Label>
                        <Input
                          id={`purchase-item-code-${idx}`}
                          value={item.productCode}
                          onChange={(e) =>
                            updateItem(idx, { productCode: e.target.value })
                          }
                          placeholder="e.g. OS1"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-1 sm:col-span-3">
                        <Label
                          htmlFor={`purchase-item-unit-${idx}`}
                          className="text-xs"
                        >
                          Unit
                        </Label>
                        <select
                          id={`purchase-item-unit-${idx}`}
                          value={item.unit}
                          aria-label={`Unit for item ${idx + 1}`}
                          onChange={(e) =>
                            updateItem(idx, {
                              unit: e.target.value as ProductUnit,
                            })
                          }
                          className="flex h-10 w-full rounded-lg border border-input bg-background px-2 text-sm shadow-sm transition-colors hover:border-slate-300 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                        >
                          {PRODUCT_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {PRODUCT_UNIT_LABELS[u]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5 col-span-2 sm:col-span-6">
                        <Label
                          htmlFor={`purchase-item-destination-${idx}`}
                          className="text-xs"
                        >
                          Destination
                        </Label>
                        <select
                          id={`purchase-item-destination-${idx}`}
                          value={item.destination}
                          aria-label={`Stock destination for item ${idx + 1}`}
                          onChange={(e) =>
                            updateItem(idx, {
                              destination: e.target
                                .value as PurchaseDestination,
                            })
                          }
                          className="flex h-10 w-full rounded-lg border border-input bg-background px-2 text-sm shadow-sm transition-colors hover:border-slate-300 focus-visible:border-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                        >
                          {PURCHASE_DESTINATIONS.map((d) => (
                            <option key={d} value={d}>
                              {PURCHASE_DESTINATION_LABELS[d]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5 col-span-1 sm:col-span-3">
                        <Label
                          htmlFor={`purchase-item-qty-${idx}`}
                          className="text-xs"
                        >
                          Ordered qty
                        </Label>
                        <Input
                          id={`purchase-item-qty-${idx}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="0.01"
                          value={item.quantity}
                          aria-label={`Ordered quantity for item ${idx + 1}`}
                          onChange={(e) =>
                            updateItem(idx, { quantity: e.target.value })
                          }
                          className="text-right"
                        />
                      </div>
                      <div className="space-y-1.5 col-span-1 sm:col-span-3">
                        <Label
                          htmlFor={`purchase-item-cost-${idx}`}
                          className="text-xs"
                        >
                          Unit cost
                        </Label>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                            ₱
                          </span>
                          <Input
                            id={`purchase-item-cost-${idx}`}
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            aria-label={`Unit cost for item ${idx + 1}`}
                            onChange={(e) =>
                              updateItem(idx, { unitPrice: e.target.value })
                            }
                            className="pl-7 text-right"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm sm:hidden">
                      <span className="text-slate-600">Subtotal</span>
                      <span className="font-semibold tabular-nums text-slate-900">
                        {formatCurrency(subtotal)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-baseline justify-end gap-3 rounded-xl border border-brand-100 bg-brand-50/50 p-4 sm:flex-col sm:items-end sm:gap-0">
              <span className="text-xs uppercase tracking-wide text-slate-500">
                Batch total
              </span>
              <span className="font-display text-2xl font-bold tabular-nums text-slate-900">
                {formatCurrency(totals.totalAmount)}
              </span>
            </div>
          </section>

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
              {batch ? "Save changes" : "Add Purchase Batch"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
