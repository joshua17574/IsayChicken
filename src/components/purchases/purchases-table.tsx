"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PurchaseForm } from "@/components/purchases/purchase-form";
import { ReceivePurchaseDialog } from "@/components/purchases/receive-purchase-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PURCHASE_STATUS_LABELS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { deletePurchaseBatch } from "@/server/purchases";
import type { SerializedPurchaseBatch, SerializedSupplier } from "@/types";

const numberFormatter = new Intl.NumberFormat("en-PH");

function formatBatchDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function PurchasesTable({
  batches,
  suppliers = [],
  canManage = true,
  totalItems,
  grandTotal,
}: {
  batches: SerializedPurchaseBatch[];
  suppliers?: SerializedSupplier[];
  canManage?: boolean;
  totalItems: number;
  grandTotal: number;
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] =
    useState<SerializedPurchaseBatch | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deletePurchaseBatch(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Purchase batch deleted");
      setPendingDelete(null);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Delete failed";
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-sm">
        <thead className="bg-slate-900 text-white">
          <tr>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Date
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Supplier
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              DR #
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Status
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Items
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Amount
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Actions
            </th>
          </tr>
        </thead>
        <tbody>
          {batches.length === 0 ? (
            <tr>
              <td
                colSpan={7}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No purchase batches match the current filters.
              </td>
            </tr>
          ) : (
            batches.map((batch, idx) => (
              <tr
                key={batch.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {formatBatchDate(batch.date)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {batch.supplierName || "-"}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {batch.drNumber || "-"}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {PURCHASE_STATUS_LABELS[batch.status] ?? batch.status}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {numberFormatter.format(batch.totalItems)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatCurrency(batch.totalAmount)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle">
                  <div className="flex flex-wrap items-center gap-1">
                    {canManage ? <ReceivePurchaseDialog batch={batch} /> : null}
                    <PurchaseForm
                      batch={batch}
                      suppliers={suppliers}
                      trigger={
                        <Button
                          type="button"
                          size="sm"
                          className="bg-amber-500 text-white hover:bg-amber-600"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" /> Edit
                        </Button>
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      className="bg-red-600 text-white hover:bg-red-700"
                      title="Delete"
                      onClick={() => setPendingDelete(batch)}
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
        {batches.length > 0 ? (
          <tfoot>
            <tr className="bg-slate-200 font-bold text-slate-900">
              <td className="border border-slate-300 px-3 py-2" colSpan={4}>
                Total
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {numberFormatter.format(totalItems)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {formatCurrency(grandTotal)}
              </td>
              <td className="border border-slate-300 px-3 py-2"></td>
            </tr>
          </tfoot>
        ) : null}
      </table>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this purchase batch?"
        description={
          pendingDelete ? (
            <span>
              Batch{" "}
              <strong className="text-slate-800">
                {pendingDelete.drNumber || pendingDelete.supplierName || "—"}
              </strong>{" "}
              from {formatBatchDate(pendingDelete.date)} will be removed.
            </span>
          ) : null
        }
        confirmLabel="Delete batch"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
