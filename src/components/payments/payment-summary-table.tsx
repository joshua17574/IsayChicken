import Link from "next/link";

import { toDecimalString } from "@/lib/money";
import type { SerializedCustomerPaymentSummary } from "@/types";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const intFmt = new Intl.NumberFormat("en-PH");

function formatPesos(centavos: number): string {
  return decFmt.format(Number(toDecimalString(centavos)));
}

export function PaymentSummaryTable({
  rows,
}: {
  rows: SerializedCustomerPaymentSummary[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-sm">
        <thead className="bg-blue-100 text-slate-900">
          <tr>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Customer
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Sales (₱)
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Paid (₱)
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Balance (₱)
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Packs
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
                colSpan={6}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No customers match the current filters.
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={row.customerId}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {row.customerName}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatPesos(row.totalSales)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {formatPesos(row.totalPaid)}
                </td>
                <td
                  className={[
                    "border border-slate-300 px-3 py-2 text-right align-middle font-semibold",
                    row.balance > 0 ? "text-red-600" : "text-emerald-700",
                  ].join(" ")}
                >
                  {formatPesos(row.balance)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {intFmt.format(row.totalPacks)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-center align-middle no-print">
                  <Link
                    href={`/payments/new?customer_id=${row.customerId}`}
                    className="inline-flex h-8 items-center justify-center rounded-md bg-emerald-600 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
                  >
                    Record Payment
                  </Link>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
