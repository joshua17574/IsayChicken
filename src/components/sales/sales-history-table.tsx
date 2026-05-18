"use client";

import { Eye, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteSale } from "@/server/sales";
import type { SerializedSale } from "@/types";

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

export function SalesHistoryTable({
  sales,
  canManage,
  startIndex,
}: {
  sales: SerializedSale[];
  canManage: boolean;
  startIndex: number;
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedSale | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteSale(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Sale deleted");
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
              #
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Date
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Receipt #
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Customer
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Discount
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              User
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold no-print">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {sales.length === 0 ? (
            <tr>
              <td
                colSpan={8}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No sales match the current filters.
              </td>
            </tr>
          ) : (
            sales.map((sale, idx) => (
              <tr
                key={sale.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {startIndex + idx + 1}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {formatDate(sale.saleDate)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {sale.receiptNumber}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {sale.customerName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(sale.total)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {sale.discount > 0 ? decFmt.format(sale.discount) : ""}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {sale.cashierName}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle no-print">
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      asChild
                      type="button"
                      size="sm"
                      variant="outline"
                      className="border-blue-200 text-blue-700 hover:bg-blue-50"
                      title="View"
                    >
                      <Link href={`/sales/history/${sale.id}`}>
                        <Eye className="h-4 w-4" /> View
                      </Link>
                    </Button>
                    {canManage ? (
                      <Button
                        type="button"
                        size="sm"
                        className="bg-red-600 text-white hover:bg-red-700"
                        title="Delete"
                        onClick={() => setPendingDelete(sale)}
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
      </table>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this sale?"
        description={
          pendingDelete ? (
            <span>
              Receipt{" "}
              <strong className="text-slate-800">
                {pendingDelete.receiptNumber}
              </strong>{" "}
              will be removed and stock adjustments reversed.
            </span>
          ) : null
        }
        confirmLabel="Delete sale"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
