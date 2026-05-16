import { formatDate } from "@/lib/utils";
import type { SerializedInventoryLog } from "@/types";

const decFmt = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function StockMovementLogTable({
  logs,
}: {
  logs: SerializedInventoryLog[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full table-auto border-collapse text-sm">
        <thead className="bg-slate-100 text-slate-900">
          <tr>
            <th className="border border-slate-300 px-3 py-2 text-center font-semibold">
              #
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Date
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Action
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Quantity
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              Previous
            </th>
            <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
              New
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              User
            </th>
            <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
              Reason
            </th>
          </tr>
        </thead>
        <tbody>
          {logs.length === 0 ? (
            <tr>
              <td
                colSpan={8}
                className="border border-slate-300 px-3 py-6 text-center text-slate-500"
              >
                No stock movement history for this product yet.
              </td>
            </tr>
          ) : (
            logs.map((log, idx) => (
              <tr
                key={log.id}
                className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}
              >
                <td className="border border-slate-300 px-3 py-2 text-center align-middle text-slate-900">
                  {idx + 1}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-700">
                  {formatDate(log.createdAt)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-900">
                  {log.action}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-900">
                  {log.quantity > 0 ? "+" : ""}
                  {decFmt.format(log.quantity)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-700">
                  {decFmt.format(log.previousStock)}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right align-middle text-slate-700">
                  {decFmt.format(log.newStock)}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-700">
                  {log.userName || "—"}
                </td>
                <td className="border border-slate-300 px-3 py-2 align-middle text-slate-700">
                  {log.reason || "—"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
