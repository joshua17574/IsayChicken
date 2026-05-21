"use client";

import { Loader2, PackageCheck } from "lucide-react";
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
import { PURCHASE_DESTINATION_LABELS } from "@/lib/constants";
import { fromDecimalString, toDecimalString } from "@/lib/money";
import { receivePurchaseBatch } from "@/server/purchases";
import type { SerializedPurchaseBatch } from "@/types";

function todayDatetimeLocal(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60_000);
  return local.toISOString().slice(0, 16);
}

type RowState = {
  receivedQuantity: string;
  unitCost: string;
};

export function ReceivePurchaseDialog({
  batch,
}: {
  batch: SerializedPurchaseBatch;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [receivedDate, setReceivedDate] = useState<string>(todayDatetimeLocal());
  const [rows, setRows] = useState<RowState[]>(() =>
    batch.items.map((item) => ({
      receivedQuantity: String(item.orderedQuantity ?? item.quantity ?? 0),
      unitCost: toDecimalString(item.unitCost ?? item.unitPrice ?? 0),
    })),
  );

  const alreadyReceived =
    batch.status === "received" || batch.status === "cancelled";

  const variance = useMemo(
    () =>
      batch.items.map((item, idx) => {
        const ordered = item.orderedQuantity ?? item.quantity ?? 0;
        const received = Number(rows[idx]?.receivedQuantity ?? 0) || 0;
        return received - ordered;
      }),
    [batch.items, rows],
  );

  const hasShortage = variance.some((v) => v < 0);

  function updateRow(index: number, patch: Partial<RowState>) {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      const payload = {
        receivedDate,
        status: (hasShortage ? "partial" : "received") as "received" | "partial",
        items: rows.map((row, index) => ({
          index,
          receivedQuantity: Number(row.receivedQuantity) || 0,
          unitCost: fromDecimalString(row.unitCost || "0"),
        })),
      };
      const result = await receivePurchaseBatch(batch.id, payload);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        hasShortage
          ? "Purchase batch received (partial)"
          : "Purchase batch received",
      );
      setOpen(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Receive failed";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          className="bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          title="Receive"
          disabled={alreadyReceived}
        >
          <PackageCheck className="h-4 w-4" /> Receive
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Receive Purchase Batch</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <Label className="text-xs">Supplier</Label>
              <Input value={batch.supplierName || "-"} readOnly />
            </div>
            <div>
              <Label className="text-xs">DR Number</Label>
              <Input value={batch.drNumber || "-"} readOnly />
            </div>
            <div>
              <Label className="text-xs">Received Date</Label>
              <Input
                type="datetime-local"
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label className="text-xs">Current Status</Label>
              <Input value={batch.status} readOnly />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200">
            <div className="overflow-x-auto">
              <table className="w-full table-auto text-sm">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Item</th>
                    <th className="px-3 py-2 text-left font-semibold">Code</th>
                    <th className="px-3 py-2 text-left font-semibold">Unit</th>
                    <th className="px-3 py-2 text-left font-semibold">
                      Destination
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Ordered
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Received
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Unit Cost
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Variance
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {batch.items.map((item, idx) => {
                    const ordered = item.orderedQuantity ?? item.quantity ?? 0;
                    const v = variance[idx] ?? 0;
                    return (
                      <tr
                        key={idx}
                        className="border-t border-slate-100 align-middle"
                      >
                        <td className="px-3 py-2">{item.name}</td>
                        <td className="px-3 py-2 text-slate-700">
                          {item.productCode || "-"}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {item.unit}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {
                            PURCHASE_DESTINATION_LABELS[
                              item.destination ?? "bodega"
                            ]
                          }
                        </td>
                        <td className="px-3 py-2 text-right">{ordered}</td>
                        <td className="px-3 py-2">
                          <Input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={rows[idx]?.receivedQuantity ?? "0"}
                            onChange={(e) =>
                              updateRow(idx, {
                                receivedQuantity: e.target.value,
                              })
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
                            value={rows[idx]?.unitCost ?? "0"}
                            onChange={(e) =>
                              updateRow(idx, { unitCost: e.target.value })
                            }
                            className="text-right"
                          />
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-medium ${
                            v < 0
                              ? "text-rose-600"
                              : v > 0
                                ? "text-emerald-600"
                                : "text-slate-700"
                          }`}
                        >
                          {v}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            Items will be added to the matching destination on receive — bodega
            items appear in Bodega Stock Movement, grocery items in Grocery
            Stock Movement. New products are created automatically when the
            code or name doesn't match an existing one.
          </p>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading || alreadyReceived}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {hasShortage ? "Receive (Partial)" : "Confirm Receiving"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
