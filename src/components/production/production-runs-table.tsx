"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PRODUCT_UNIT_LABELS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { deleteProductionRun } from "@/server/productionRuns";
import type { SerializedProductionRun } from "@/types";

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ProductionRunsTable({
  rows,
  canDelete,
}: {
  rows: SerializedProductionRun[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] =
    useState<SerializedProductionRun | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteProductionRun(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Production run deleted");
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
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
          <tr>
            <th className="px-3 py-2 font-semibold" style={{ width: 140 }}>
              Date
            </th>
            <th className="px-3 py-2 font-semibold">Recipe</th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 100 }}>
              Batches
            </th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 140 }}>
              Yield
            </th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 160 }}>
              Total Cost
            </th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 160 }}>
              Cost / unit
            </th>
            <th className="px-3 py-2 font-semibold" style={{ width: 160 }}>
              By
            </th>
            {canDelete ? (
              <th className="px-3 py-2 text-center font-semibold no-print" style={{ width: 120 }}>
                Action
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={canDelete ? 8 : 7}
                className="border-t border-slate-100 px-3 py-6 text-center text-slate-500"
              >
                No production runs recorded yet.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={row.id}
                className={
                  "border-t border-slate-100 " +
                  (idx % 2 === 0 ? "bg-white" : "bg-slate-50/40")
                }
              >
                <td className="px-3 py-2 align-middle text-slate-900">
                  {formatDate(row.runDate)}
                </td>
                <td className="px-3 py-2 align-middle">
                  <div className="font-semibold text-slate-900">
                    {row.recipeName}
                  </div>
                  {row.outputProductName ? (
                    <div className="text-xs text-slate-500">
                      Output: {row.outputProductName}
                    </div>
                  ) : null}
                  {row.notes ? (
                    <div className="text-xs italic text-slate-500">
                      {row.notes}
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums text-slate-900">
                  {row.batches}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums text-slate-900">
                  {row.yieldQuantity} {PRODUCT_UNIT_LABELS[row.outputUnit]}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums text-slate-900">
                  {formatCurrency(row.totalCost)}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums font-semibold text-brand-700">
                  {formatCurrency(row.costPerOutputUnit)}
                </td>
                <td className="px-3 py-2 align-middle text-slate-700">
                  {row.cashierName || "—"}
                </td>
                {canDelete ? (
                  <td className="px-3 py-2 align-middle no-print">
                    <div className="flex items-center justify-center">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-700 hover:bg-red-50"
                        onClick={() => setPendingDelete(row)}
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </Button>
                    </div>
                  </td>
                ) : null}
              </tr>
            ))
          )}
        </tbody>
      </table>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this production run?"
        description={
          pendingDelete ? (
            <span>
              Run for{" "}
              <strong className="text-slate-800">
                {pendingDelete.recipeName}
              </strong>{" "}
              on {formatDate(pendingDelete.runDate)} will be removed.
            </span>
          ) : null
        }
        confirmLabel="Delete run"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
