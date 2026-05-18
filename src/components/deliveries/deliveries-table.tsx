"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { DeliveryForm } from "@/components/deliveries/delivery-form";
import { ReceiveDeliveryDialog } from "@/components/deliveries/receive-delivery-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils";
import { deleteDelivery } from "@/server/deliveries";
import type { SerializedDelivery, SerializedSupplier } from "@/types";

const numberFormatter = new Intl.NumberFormat("en-PH");
const decimalFormatter = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatDeliveryDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function DeliveryViewDialog({ delivery }: { delivery: SerializedDelivery }) {
  const [open, setOpen] = useState(false);
  const rows: { label: string; value: string }[] = [
    { label: "Supplier", value: delivery.supplierName },
    { label: "Delivery Code", value: delivery.deliveryCode || "-" },
    { label: "Receipt #", value: delivery.receiptNumber || "-" },
    { label: "Total Bags", value: numberFormatter.format(delivery.totalBags) },
    {
      label: "Total Kilos",
      value: decimalFormatter.format(delivery.totalKilos),
    },
    {
      label: "Total Pieces",
      value: numberFormatter.format(delivery.totalPieces),
    },
    { label: "Total Amount", value: formatCurrency(delivery.totalAmount) },
    { label: "Delivery Date", value: formatDeliveryDate(delivery.deliveryDate) },
    { label: "Remarks", value: delivery.remarks || "-" },
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          className="bg-sky-500 text-white hover:bg-sky-600"
          title="View"
        >
          <Eye className="h-4 w-4" /> View
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delivery Details</DialogTitle>
        </DialogHeader>
        <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="col-span-1 font-semibold text-slate-700">
                {row.label}
              </dt>
              <dd className="col-span-2 text-slate-900">{row.value}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}

export function DeliveriesTable({
  deliveries,
  suppliers,
  canManage,
  totals,
}: {
  deliveries: SerializedDelivery[];
  suppliers: SerializedSupplier[];
  canManage: boolean;
  totals: {
    totalBags: number;
    totalKilos: number;
    totalPieces: number;
    totalAmount: number;
  };
}) {
  const router = useRouter();
  const [pendingDelete, setPendingDelete] = useState<SerializedDelivery | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const result = await deleteDelivery(pendingDelete.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Delivery deleted");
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
              Supplier
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Delivery Code
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Receipt #
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Bags
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Kilos
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Pieces
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Amount
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Delivery Date
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Remarks
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold no-print">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {deliveries.length === 0 ? (
            <tr>
              <td
                colSpan={10}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No deliveries match the current filters.
              </td>
            </tr>
          ) : (
            deliveries.map((delivery, idx) => (
              <tr
                key={delivery.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {delivery.supplierName}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {delivery.deliveryCode || "-"}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {delivery.receiptNumber || "-"}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {numberFormatter.format(delivery.totalBags)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decimalFormatter.format(delivery.totalKilos)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {numberFormatter.format(delivery.totalPieces)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatCurrency(delivery.totalAmount)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {formatDeliveryDate(delivery.deliveryDate)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {delivery.remarks || "-"}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle no-print">
                  <div className="flex flex-wrap items-center gap-1">
                    <DeliveryViewDialog delivery={delivery} />
                    {canManage ? (
                      <>
                        <ReceiveDeliveryDialog delivery={delivery} />
                        <DeliveryForm
                          delivery={delivery}
                          suppliers={suppliers}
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
                          onClick={() => setPendingDelete(delivery)}
                        >
                          <Trash2 className="h-4 w-4" /> Delete
                        </Button>
                      </>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
        {deliveries.length > 0 ? (
          <tfoot>
            <tr className="bg-slate-200 font-bold text-slate-900">
              <td className="border border-slate-300 px-3 py-2" colSpan={3}>
                Total
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {numberFormatter.format(totals.totalBags)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decimalFormatter.format(totals.totalKilos)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {numberFormatter.format(totals.totalPieces)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {formatCurrency(totals.totalAmount)}
              </td>
              <td className="border border-slate-300 px-3 py-2" colSpan={2}>
              </td>
              <td className="border border-slate-300 px-3 py-2 no-print"></td>
            </tr>
          </tfoot>
        ) : null}
      </table>
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete this delivery?"
        description={
          pendingDelete ? (
            <span>
              Delivery from{" "}
              <strong className="text-slate-800">
                {pendingDelete.supplierName}
              </strong>{" "}
              on {formatDeliveryDate(pendingDelete.deliveryDate)} will be
              removed.
            </span>
          ) : null
        }
        confirmLabel="Delete delivery"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
