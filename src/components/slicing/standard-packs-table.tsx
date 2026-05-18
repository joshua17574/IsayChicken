"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { StandardPackForm } from "@/components/slicing/standard-pack-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { deleteStandardPack } from "@/server/slicing";
import type { SerializedProduct, SerializedStandardPack } from "@/types";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const intFmt = new Intl.NumberFormat("en-PH");

export function StandardPacksTable({
  packs,
  products,
  canManage,
  startIndex,
}: {
  packs: SerializedStandardPack[];
  products: SerializedProduct[];
  canManage: boolean;
  startIndex: number;
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] =
    useState<SerializedStandardPack | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteStandardPack(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Standard pack deleted");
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
              ID
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Whole Chicken
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Product
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Standard Packing
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Standard Slice
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Chicken Size Type
            </th>
            {canManage ? (
              <th className="border border-slate-700 px-3 py-2 text-left font-semibold no-print">
                Action
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {packs.length === 0 ? (
            <tr>
              <td
                colSpan={canManage ? 7 : 6}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No standard packs match the current filters.
              </td>
            </tr>
          ) : (
            packs.map((pack, idx) => (
              <tr
                key={pack.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {intFmt.format(startIndex + idx + 1)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {pack.wholeChickenName}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {pack.productName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(pack.standardPacking)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(pack.standardSlice)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {pack.chickenSizeType || "-"}
                </td>
                {canManage ? (
                  <td className="border border-slate-300 px-3 py-2 align-middle no-print">
                    <div className="flex flex-wrap items-center gap-1">
                      <StandardPackForm
                        pack={pack}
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
                        onClick={() => setPendingDelete(pack)}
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
        title="Delete this standard pack?"
        description={
          pendingDelete ? (
            <span>
              Standard pack for{" "}
              <strong className="text-slate-800">
                {pendingDelete.productName}
              </strong>{" "}
              will be removed.
            </span>
          ) : null
        }
        confirmLabel="Delete pack"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
