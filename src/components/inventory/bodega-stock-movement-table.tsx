import Link from "next/link";

import { formatPesos } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import type { SerializedStockMovementRow } from "@/types";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function BodegaStockMovementTable({
  rows,
}: {
  rows: SerializedStockMovementRow[];
}) {
  const totals = rows.reduce(
    (acc, r) => {
      acc.stockIn += r.inPcs;
      acc.stockOut += r.outQty;
      acc.currentStock += r.currentStock;
      return acc;
    },
    { stockIn: 0, stockOut: 0, currentStock: 0 },
  );

  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-sm">
        <thead className="bg-slate-100 text-slate-900">
          <tr>
            <th className="border border-slate-300 px-3 py-2 text-center font-semibold">
              #
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Product
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Stock In
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Stock Out
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Current Stock
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Price
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Date Added
            </th>
            <th className="border border-slate-300 px-3 py-2 text-center font-semibold no-print">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={8}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No bodega stock records match the current filters.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={row.productId}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 text-center align-middle text-slate-900">
                  {idx + 1}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {row.productName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.inPcs)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.outQty)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.currentStock)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatPesos(row.price)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-700">
                  {formatDate(row.createdAt)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center align-middle no-print">
                  <Link
                    href={`/inventory/bodega/${row.productId}`}
                    className="inline-flex h-8 items-center justify-center rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))
          )}
        </tbody>
        {rows.length > 0 ? (
          <tfoot>
            <tr className="bg-slate-100 font-semibold text-slate-900">
              <td
                colSpan={2}
                className="border border-slate-300 px-3 py-2 text-right"
              >
                Total
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.stockIn)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.stockOut)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.currentStock)}
              </td>
              <td className="border border-slate-300 px-3 py-2"></td>
              <td className="border border-slate-300 px-3 py-2"></td>
              <td className="border border-slate-300 px-3 py-2 no-print"></td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
