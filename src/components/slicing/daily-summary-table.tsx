import type { SerializedSliceDailySummary } from "@/types";

const intFmt = new Intl.NumberFormat("en-PH");
const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function DailySummaryTable({
  rows,
  totals,
}: {
  rows: SerializedSliceDailySummary[];
  totals: {
    quantityToSlice: number;
    actualSlicedPcs: number;
    actualPacks: number;
    variance: number;
    kilos: number;
    bags: number;
  };
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-sm">
        <thead className="bg-slate-900 text-white">
          <tr>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Date
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Sliced Product
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Qty to Slice
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Actual PCS
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Packs
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Variance
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Kilos
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Total Bags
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
                No slicing records match the current filters.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={`${row.date}-${row.slicedProductId ?? row.slicedProductName}-${idx}`}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {row.date}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {row.slicedProductName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(row.totalQuantityToSlice)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(row.totalActualSlicedPcs)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(row.totalActualPacks)}
                </td>
                <td
                  className={[
                    "border border-slate-300 px-3 py-2 text-right align-middle",
                    row.totalVariance < 0
                      ? "text-red-600"
                      : row.totalVariance > 0
                        ? "text-emerald-700"
                        : "text-slate-900",
                  ].join(" ")}
                >
                  {intFmt.format(row.totalVariance)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(row.totalKilos)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(row.totalBags)}
                </td>
              </tr>
            ))
          )}
        </tbody>
        {rows.length > 0 ? (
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
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
