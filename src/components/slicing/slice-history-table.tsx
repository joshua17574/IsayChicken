"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { SliceForm } from "@/components/slicing/slice-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteSliceRecord } from "@/server/slicing";
import type { SerializedProduct, SerializedSliceRecord } from "@/types";

const intFmt = new Intl.NumberFormat("en-PH");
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

export function SliceHistoryTable({
  records,
  products,
  canManage,
  totals,
}: {
  records: SerializedSliceRecord[];
  products: SerializedProduct[];
  canManage: boolean;
  totals: {
    quantityToSlice: number;
    actualSlicedPcs: number;
    actualPacks: number;
    variance: number;
    kilos: number;
    bags: number;
  };
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] =
    useState<SerializedSliceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteSliceRecord(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Slicing record deleted");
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
              Main Product
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Sliced Product
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Qty to Slice
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Actual Sliced PCS
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Standard Packing
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Actual Packs
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Variance
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Kilos
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Bags
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Slicing Date
            </th>
            {canManage ? (
              <th className="border border-slate-700 px-3 py-2 text-left font-semibold no-print">
                Action
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {records.length === 0 ? (
            <tr>
              <td
                colSpan={canManage ? 11 : 10}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No slicing records match the current filters.
              </td>
            </tr>
          ) : (
            records.map((record, idx) => (
              <tr
                key={record.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {record.mainProductName}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {record.slicedProductName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(record.quantityToSlice)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(record.actualSlicedPcs)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(record.standardPacking)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(record.actualPacks)}
                </td>
                <td
                  className={[
                    "border border-slate-300 px-3 py-2 text-right align-middle",
                    record.variance < 0
                      ? "text-red-600"
                      : record.variance > 0
                        ? "text-emerald-700"
                        : "text-slate-900",
                  ].join(" ")}
                >
                  {intFmt.format(record.variance)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(record.kilos)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(record.bags)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {formatDate(record.slicingDate)}
                </td>
                {canManage ? (
                  <td className="border border-slate-300 px-3 py-2 align-middle no-print">
                    <div className="flex flex-wrap items-center gap-1">
                      <SliceForm
                        record={record}
                        products={products}
                        trigger={
                          <Button
                            type="button"
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            title="Update"
                          >
                            <Pencil className="h-4 w-4" /> Update
                          </Button>
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        className="bg-red-600 text-white hover:bg-red-700"
                        title="Delete"
                        onClick={() => setPendingDelete(record)}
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
        {records.length > 0 ? (
          <tfoot>
            <tr className="bg-amber-100 font-bold text-slate-900">
              <td className="border border-slate-300 px-3 py-2 text-right" colSpan={2}>
                TOTAL:
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {intFmt.format(totals.quantityToSlice)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {intFmt.format(totals.actualSlicedPcs)}
              </td>
              <td className="border border-slate-300 px-3 py-2"></td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {intFmt.format(totals.actualPacks)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {intFmt.format(totals.variance)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.kilos)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {intFmt.format(totals.bags)}
              </td>
              <td className="border border-slate-300 px-3 py-2"></td>
              {canManage ? (
                <td className="border border-slate-300 px-3 py-2 no-print"></td>
              ) : null}
            </tr>
          </tfoot>
        ) : null}
      </table>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this slicing record?"
        description={
          pendingDelete ? (
            <span>
              Slicing record for{" "}
              <strong className="text-slate-800">
                {pendingDelete.mainProductName}
              </strong>{" "}
              will be removed.
            </span>
          ) : null
        }
        confirmLabel="Delete record"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
