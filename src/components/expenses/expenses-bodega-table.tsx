"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EXPENSE_CATEGORY_LABELS } from "@/lib/constants";
import { deleteExpenseBodega } from "@/server/expensesBodega";
import type { SerializedExpenseBodega } from "@/types";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function ExpensesBodegaTable({
  rows,
  startIndex,
  totalAmount,
  canManage,
}: {
  rows: SerializedExpenseBodega[];
  startIndex: number;
  totalAmount: number;
  canManage: boolean;
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] =
    useState<SerializedExpenseBodega | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteExpenseBodega(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Expense deleted");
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
        <thead className="bg-slate-100 text-slate-900">
          <tr>
            <th className="border border-slate-300 px-3 py-2 text-center font-semibold" style={{ width: 80 }}>
              #
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Name
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold" style={{ width: 180 }}>
              Category
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold" style={{ width: 140 }}>
              Date
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold" style={{ width: 160 }}>
              Amount
            </th>
            <th className="border border-slate-300 px-3 py-2 text-center font-semibold no-print" style={{ width: 200 }}>
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No expenses match the current filters.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={row.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 text-center align-middle text-slate-900">
                  {startIndex + idx + 1}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {row.name}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {EXPENSE_CATEGORY_LABELS[row.category]}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {formatDate(row.expenseDate)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.amount)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle no-print">
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    <Button
                      asChild
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-slate-300 text-slate-700 hover:bg-slate-100"
                      title="Edit"
                    >
                      <Link href={`/expenses/${row.id}/edit`}>
                        <Pencil className="h-4 w-4" /> Edit
                      </Link>
                    </Button>
                    {canManage ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-700 hover:bg-red-50"
                        title="Delete"
                        onClick={() => setPendingDelete(row)}
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </Button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
        {rows.length > 0 ? (
          <tfoot>
            <tr className="bg-slate-100 font-semibold">
              <td
                colSpan={3}
                className="border border-slate-300 px-3 py-2 text-right text-slate-900"
              >
                Total
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right text-slate-900">
                {decFmt.format(totalAmount)}
              </td>
              <td className="border border-slate-300 px-3 py-2 no-print" />
            </tr>
          </tfoot>
        ) : null}
      </table>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this expense?"
        description={
          pendingDelete ? (
            <span>
              <strong className="text-slate-800">{pendingDelete.name}</strong>{" "}
              ({EXPENSE_CATEGORY_LABELS[pendingDelete.category]}) will be
              permanently removed.
            </span>
          ) : null
        }
        confirmLabel="Delete expense"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
