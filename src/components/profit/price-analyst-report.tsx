import { CalendarRange } from "lucide-react";

import { formatCurrency } from "@/lib/utils";
import type { PriceAnalystReport } from "@/server/profit";

const dateFmt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatDate(value: string): string {
  if (!value) return "";
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return dateFmt.format(parsed);
}

export function PriceAnalystReportView({
  startDate,
  endDate,
  report,
}: {
  startDate: string;
  endDate: string;
  report: PriceAnalystReport | null;
}) {
  if (!startDate || !endDate) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-sm no-print">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <CalendarRange className="h-5 w-5" />
          </span>
          <div>
            <p className="text-base font-semibold">No date range selected</p>
            <p className="mt-1 text-amber-800">
              Pick a <strong>Start Date</strong> and an{" "}
              <strong>End Date</strong> above, then click{" "}
              <span className="font-semibold">Filter</span> to run the analysis.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!report) return null;
  const rows = report.rows;

  // Group by category for cleaner reading
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = groups.get(row.category) ?? [];
    list.push(row);
    groups.set(row.category, list);
  }

  return (
    <div className="printable rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="hidden flex-col items-center gap-1 border-b border-slate-200 px-6 py-4 text-center print:flex">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Price Analyst
        </h1>
        <p className="text-xs text-slate-600">
          {formatDate(startDate)} &mdash; {formatDate(endDate)} — target markup{" "}
          {report.targetMarkupPercent}%
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
        <strong className="text-sm font-semibold text-slate-900">
          Price Analyst (target markup {report.targetMarkupPercent}%)
        </strong>
        <span className="text-xs text-slate-500">
          {formatDate(startDate)} &mdash; {formatDate(endDate)}
        </span>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        {rows.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-300 bg-slate-50/60 py-12 text-center text-sm text-slate-600">
            No products to analyze.
          </div>
        ) : (
          Array.from(groups.entries()).map(([category, items]) => (
            <div
              key={category}
              className="overflow-x-auto rounded-md border border-slate-200"
            >
              <div className="bg-slate-100/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
                {category || "Uncategorized"}
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Product</th>
                    <th className="px-3 py-2 text-right font-semibold">Cost</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Current Price
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">Margin</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Markup %
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Qty Sold
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Revenue
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Suggested Price
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => {
                    const diff = row.suggestedPrice - row.price;
                    return (
                      <tr
                        key={row.productId}
                        className="border-t border-slate-100"
                      >
                        <td className="px-3 py-2 align-top text-slate-900">
                          <div className="font-medium">{row.productName}</div>
                          <div className="text-xs text-slate-500">
                            per {row.unit || "unit"}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {formatCurrency(row.cost)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {formatCurrency(row.price)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono tabular-nums ${
                            row.margin >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {formatCurrency(row.margin)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {row.markupPercent.toFixed(1)}%
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {row.quantitySold}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {formatCurrency(row.revenue)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="font-mono font-semibold tabular-nums text-brand-700">
                            {formatCurrency(row.suggestedPrice)}
                          </div>
                          {row.cost > 0 ? (
                            <div
                              className={`text-xs font-medium ${
                                diff > 0
                                  ? "text-amber-700"
                                  : diff < 0
                                    ? "text-emerald-700"
                                    : "text-slate-500"
                              }`}
                            >
                              {diff > 0
                                ? `↑ ${formatCurrency(diff)} vs current`
                                : diff < 0
                                  ? `↓ ${formatCurrency(Math.abs(diff))} vs current`
                                  : "matches current"}
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
