"use client";

import { Pencil, PlayCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PRODUCT_UNIT_LABELS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import { deleteRecipe } from "@/server/recipes";
import type { SerializedRecipe } from "@/types";

export function RecipesTable({ rows }: { rows: SerializedRecipe[] }) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedRecipe | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteRecipe(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Recipe deleted");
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
            <th className="px-3 py-2 font-semibold">Recipe</th>
            <th className="px-3 py-2 font-semibold" style={{ width: 200 }}>
              Output
            </th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 140 }}>
              Yield / batch
            </th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 160 }}>
              Batch cost
            </th>
            <th className="px-3 py-2 text-right font-semibold" style={{ width: 160 }}>
              Cost / unit
            </th>
            <th className="px-3 py-2 text-center font-semibold" style={{ width: 100 }}>
              Status
            </th>
            <th className="px-3 py-2 text-center font-semibold no-print" style={{ width: 220 }}>
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={7}
                className="border-t border-slate-100 px-3 py-6 text-center text-slate-500"
              >
                No recipes yet. Add one to start tracking cost-to-produce.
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
                <td className="px-3 py-2 align-middle">
                  <div className="font-semibold text-slate-900">{row.name}</div>
                  {row.description ? (
                    <div className="text-xs text-slate-500">
                      {row.description}
                    </div>
                  ) : null}
                </td>
                <td className="px-3 py-2 align-middle text-slate-700">
                  {row.outputProductName || "—"}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums text-slate-900">
                  {row.batchYield} {PRODUCT_UNIT_LABELS[row.outputUnit]}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums text-slate-900">
                  {formatCurrency(row.totalBatchCost)}
                </td>
                <td className="px-3 py-2 text-right align-middle font-mono tabular-nums font-semibold text-brand-700">
                  {formatCurrency(row.costPerOutputUnit)}
                </td>
                <td className="px-3 py-2 text-center align-middle">
                  {row.active ? (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                      Active
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      Inactive
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 align-middle no-print">
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    <Button asChild type="button" size="sm" variant="outline">
                      <Link href={`/production/new?recipeId=${row.id}`}>
                        <PlayCircle className="h-4 w-4" /> Run
                      </Link>
                    </Button>
                    <Button asChild type="button" size="sm" variant="outline">
                      <Link href={`/recipes/${row.id}/edit`}>
                        <Pencil className="h-4 w-4" /> Edit
                      </Link>
                    </Button>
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
        title="Delete this recipe?"
        description={
          pendingDelete ? (
            <span>
              <strong className="text-slate-800">{pendingDelete.name}</strong>{" "}
              and its ingredient list will be permanently removed.
            </span>
          ) : null
        }
        confirmLabel="Delete recipe"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
