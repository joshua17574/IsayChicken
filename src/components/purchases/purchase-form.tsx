"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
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
import {
  PRODUCT_UNITS,
  PRODUCT_UNIT_LABELS,
  PURCHASE_STATUSES,
  PURCHASE_STATUS_LABELS,
  type ProductUnit,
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
  quantity: string;
  unitPrice: string;
};

function emptyLine(): LineItem {
  return {
    name: "",
    productCode: "",
    unit: "piece",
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
  const [notes, setNotes] = useState<string>(batch?.notes ?? "");
  const [supplierId, setSupplierId] = useState<string>(batch?.supplierId ?? "");
  const [supplierName, setSupplierName] = useState<string>(
    batch?.supplierName ?? "",
  );
  const [drNumber, setDrNumber] = useState<string>(batch?.drNumber ?? "");
  const [status, setStatus] = useState<PurchaseStatus>(
    (batch?.status ?? "draft") as PurchaseStatus,
  );
  const [items, setItems] = useState<LineItem[]>(
    batch && batch.items.length > 0
      ? batch.items.map((it) => ({
          name: it.name,
          productCode: it.productCode ?? "",
          unit: (it.unit ?? "piece") as ProductUnit,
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
    const rows = items.map((item) => {
      const qty = Number(item.quantity) || 0;
      return {
        quantity: qty,
        subtotal: mul(moneyInputOrZero(item.unitPrice), qty),
      };
    });
    return {
      totalItems: rows.reduce((sum, item) => sum + item.quantity, 0),
      totalAmount: add(...rows.map((item) => item.subtotal)),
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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>
            {batch ? "Edit Purchase Batch" : "Add Purchase Batch"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <Label className="text-xs">Date</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PurchaseStatus)}
                className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {PURCHASE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {PURCHASE_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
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
            <div className="md:col-span-2">
              <Label className="text-xs">Notes</Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes"
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
              <h5 className="text-sm font-semibold text-slate-900">Items</h5>
              <Button
                type="button"
                size="sm"
                onClick={addItem}
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" /> Add Item
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full table-auto text-sm">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Item</th>
                    <th className="px-3 py-2 text-left font-semibold">Code</th>
                    <th className="px-3 py-2 text-left font-semibold">Unit</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Ordered Qty
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Unit Cost
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Subtotal
                    </th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, idx) => {
                    const qty = Number(item.quantity) || 0;
                    const price = moneyInputOrZero(item.unitPrice);
                    const subtotal = mul(price, qty);
                    return (
                      <tr
                        key={idx}
                        className="border-t border-slate-100 align-middle"
                      >
                        <td className="px-3 py-2">
                          <Input
                            value={item.name}
                            onChange={(e) =>
                              updateItem(idx, { name: e.target.value })
                            }
                            placeholder="Item name"
                            required
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            value={item.productCode}
                            onChange={(e) =>
                              updateItem(idx, { productCode: e.target.value })
                            }
                            placeholder="e.g. OS1"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={item.unit}
                            onChange={(e) =>
                              updateItem(idx, {
                                unit: e.target.value as ProductUnit,
                              })
                            }
                            className="block h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                          >
                            {PRODUCT_UNITS.map((u) => (
                              <option key={u} value={u}>
                                {PRODUCT_UNIT_LABELS[u]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(idx, { quantity: e.target.value })
                            }
                            className="text-right"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateItem(idx, { unitPrice: e.target.value })
                            }
                            className="text-right"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-medium text-slate-700">
                          {formatCurrency(subtotal)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={items.length <= 1}
                            onClick={() => removeItem(idx)}
                            title="Remove item"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200 bg-slate-50 text-sm font-semibold">
                    <td className="px-3 py-2 text-right" colSpan={3}>
                      Totals
                    </td>
                    <td className="px-3 py-2 text-right">{totals.totalItems}</td>
                    <td className="px-3 py-2"></td>
                    <td className="px-3 py-2 text-right">
                      {formatCurrency(totals.totalAmount)}
                    </td>
                    <td className="px-3 py-2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {notes ? (
            <div>
              <Label className="text-xs">Notes preview</Label>
              <Textarea readOnly value={notes} rows={2} />
            </div>
          ) : null}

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
