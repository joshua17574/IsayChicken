import Link from "next/link";

import { formatDate } from "@/lib/utils";
import type { SerializedStockMovementRow } from "@/types";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function WholeChickenMovementTable({
  rows,
}: {
  rows: SerializedStockMovementRow[];
}) {
  const totals = rows.reduce(
    (acc, r) => {
      acc.inPcs += r.inPcs;
      acc.inBags += r.inBags;
      acc.inKilos += r.inKilos;
      acc.outQty += r.outQty;
      acc.currentStock += r.currentStock;
      return acc;
    },
    { inPcs: 0, inBags: 0, inKilos: 0, outQty: 0, currentStock: 0 },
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
              In Pcs
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              In Bags
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              In Kilos
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Out Qty
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Current Pcs
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Updated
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
                colSpan={9}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No stock movement records match the current filters.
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
                  {decFmt.format(row.inBags)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.inKilos)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.outQty)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.currentStock)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-700">
                  {formatDate(row.lastUpdated)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center align-middle no-print">
                  <Link
                    href={`/inventory/${row.productId}`}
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
                {decFmt.format(totals.inPcs)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.inBags)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.inKilos)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.outQty)}
              </td>
              <td className="border border-slate-300 px-3 py-2 text-right">
                {decFmt.format(totals.currentStock)}
              </td>
              <td className="border border-slate-300 px-3 py-2"></td>
              <td className="border border-slate-300 px-3 py-2 no-print"></td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
