import { formatPesos } from "@/lib/money";
import type { SerializedSaleLine } from "@/types";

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

function sourceBadgeClasses(source: string): string {
  if (source === "bodega") return "bg-emerald-600 text-white";
  if (source === "grocery") return "bg-amber-500 text-white";
  return "bg-sky-600 text-white";
}

function sourceLabel(source: string): string {
  if (source === "bodega") return "BODEGA";
  if (source === "grocery") return "GROCERY";
  return "WHOLE";
}

export function SaleLinesTable({
  lines,
}: {
  lines: SerializedSaleLine[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-sm">
        <thead className="bg-slate-900 text-white">
          <tr>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Sale ID
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Receipt #
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Date
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Customer
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Source
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Category
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Product
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Qty
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Price
            </th>
            <th className="border border-slate-700 px-3 py-2 text-right font-semibold">
              Line Total
            </th>
            <th className="border border-slate-700 px-3 py-2 text-left font-semibold">
              Remarks
            </th>
          </tr>
        </thead>
        <tbody>
          {lines.length === 0 ? (
            <tr>
              <td
                colSpan={11}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No sale lines match the current filters.
              </td>
            </tr>
          ) : (
            lines.map((line, idx) => (
              <tr
                key={`${line.saleId}-${idx}`}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {line.saleId.slice(-6).toUpperCase()}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {line.receiptNumber}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {formatDate(line.saleDate)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {line.customerName}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle">
                  <span
                    className={[
                      "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold",
                      sourceBadgeClasses(line.source),
                    ].join(" ")}
                  >
                    {sourceLabel(line.source)}
                  </span>
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {line.category}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {line.productName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {decFmt.format(line.quantity)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatPesos(line.price)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatPesos(line.lineTotal)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {line.remarks}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function SaleLinesTotals({
  totalQuantity,
  grandTotal,
}: {
  totalQuantity: number;
  grandTotal: number;
}) {
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-xs text-slate-500">Total Qty</div>
        <div className="text-lg font-bold text-slate-900">
          {decFmt.format(totalQuantity)}
        </div>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="text-xs text-slate-500">Grand Total (₱)</div>
        <div className="text-lg font-bold text-slate-900">
          {formatPesos(grandTotal)}
        </div>
      </div>
    </div>
  );
}
