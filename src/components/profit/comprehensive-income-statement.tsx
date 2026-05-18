import { CalendarRange } from "lucide-react";

import { formatCurrency } from "@/lib/utils";
import type { ComprehensiveIncomeReport } from "@/server/profit";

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

export function ComprehensiveIncomeStatementView({
  startDate,
  endDate,
  report,
}: {
  startDate: string;
  endDate: string;
  report: ComprehensiveIncomeReport | null;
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
              Pick a <strong>Start Date</strong> and an <strong>End Date</strong>{" "}
              above, then click <span className="font-semibold">Filter</span> to
              generate the statement.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!report) return null;

  return (
    <div className="printable space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="hidden flex-col items-center gap-1 border-b border-slate-200 px-6 py-4 text-center print:flex">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Statement of Comprehensive Income
          </h1>
          <p className="text-xs text-slate-600">
            {formatDate(startDate)} &mdash; {formatDate(endDate)}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Statement of Comprehensive Income
          </strong>
          <span className="text-xs text-slate-500">
            {formatDate(startDate)} &mdash; {formatDate(endDate)}
          </span>
        </div>
        <div className="p-4 sm:p-6 space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <SummaryCard label="Gross Sales" value={report.grossSales} tone="emerald" />
            <SummaryCard label="Cost of Sales" value={report.costOfSales} tone="rose" />
            <SummaryCard label="Gross Profit" value={report.grossProfit} tone={report.grossProfit >= 0 ? "emerald" : "rose"} />
            <SummaryCard label="Operating Exp." value={report.operatingExpenses} tone="amber" />
            <SummaryCard
              label="Net Income"
              value={report.netIncome}
              tone={report.netIncome >= 0 ? "emerald" : "rose"}
              highlight
            />
          </div>
          <p className="text-xs text-slate-500">
            Net margin: <strong>{report.marginPercent.toFixed(2)}%</strong>
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <strong className="text-sm font-semibold text-slate-900">
            Gross Sales &amp; Cost of Sales by Product Category
          </strong>
          <span className="text-xs text-slate-500">
            {report.categories.length}{" "}
            {report.categories.length === 1 ? "category" : "categories"}
          </span>
        </div>
        <div className="p-4">
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Category</th>
                  <th className="px-3 py-2 text-right font-semibold">Gross Sales</th>
                  <th className="px-3 py-2 text-right font-semibold">Cost of Sales</th>
                  <th className="px-3 py-2 text-right font-semibold">Gross Profit</th>
                  <th className="px-3 py-2 text-right font-semibold">Margin %</th>
                </tr>
              </thead>
              <tbody>
                {report.categories.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      No sales recorded in this date range.
                    </td>
                  </tr>
                ) : (
                  report.categories.map((row) => {
                    const margin =
                      row.grossSales > 0 ? (row.grossProfit / row.grossSales) * 100 : 0;
                    return (
                      <tr key={row.category} className="border-t border-slate-100">
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {row.category}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {formatCurrency(row.grossSales)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          {formatCurrency(row.costOfSales)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono tabular-nums font-semibold ${
                            row.grossProfit >= 0
                              ? "text-emerald-700"
                              : "text-rose-700"
                          }`}
                        >
                          {formatCurrency(row.grossProfit)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                          {margin.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-50/70 text-sm">
                  <td className="px-3 py-2 font-semibold text-slate-900">Totals</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatCurrency(report.grossSales)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatCurrency(report.costOfSales)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${
                      report.grossProfit >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {formatCurrency(report.grossProfit)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {report.grossSales > 0
                      ? ((report.grossProfit / report.grossSales) * 100).toFixed(1)
                      : "0.0"}
                    %
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <strong className="text-sm font-semibold text-slate-900">
            Operating Expenses by Category
          </strong>
          <span className="text-xs text-slate-500">
            Total {formatCurrency(report.operatingExpenses)}
          </span>
        </div>
        <div className="p-4">
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Category</th>
                  <th className="px-3 py-2 text-right font-semibold">Amount</th>
                  <th className="px-3 py-2 text-right font-semibold">% of Sales</th>
                </tr>
              </thead>
              <tbody>
                {report.expenses.map((row) => (
                  <tr key={row.category} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {row.label}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatCurrency(row.amount)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700">
                      {report.grossSales > 0
                        ? ((row.amount / report.grossSales) * 100).toFixed(2)
                        : "0.00"}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-50/70 text-sm">
                  <td className="px-3 py-2 font-semibold text-slate-900">Total</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-bold">
                    {formatCurrency(report.operatingExpenses)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {report.grossSales > 0
                      ? ((report.operatingExpenses / report.grossSales) * 100).toFixed(
                          2,
                        )
                      : "0.00"}
                    %
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
          <strong className="text-sm font-semibold text-slate-900">
            Weekly Breakdown
          </strong>
          <span className="text-xs text-slate-500">
            {report.weeks.length} {report.weeks.length === 1 ? "week" : "weeks"}
          </span>
        </div>
        <div className="p-4">
          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Week</th>
                  <th className="px-3 py-2 text-right font-semibold">Gross Sales</th>
                  <th className="px-3 py-2 text-right font-semibold">Cost of Sales</th>
                  <th className="px-3 py-2 text-right font-semibold">Gross Profit</th>
                  <th className="px-3 py-2 text-right font-semibold">Opex</th>
                  <th className="px-3 py-2 text-right font-semibold">Net Income</th>
                </tr>
              </thead>
              <tbody>
                {report.weeks.map((row) => (
                  <tr key={row.weekStart} className="border-t border-slate-100">
                    <td className="px-3 py-2 text-slate-900">{row.label}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatCurrency(row.grossSales)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatCurrency(row.costOfSales)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-mono tabular-nums font-semibold ${
                        row.grossProfit >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {formatCurrency(row.grossProfit)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatCurrency(row.operatingExpenses)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${
                        row.netIncome >= 0
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {formatCurrency(row.netIncome)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 bg-slate-50/70 text-sm">
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    Totals
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatCurrency(report.grossSales)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatCurrency(report.costOfSales)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${
                      report.grossProfit >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {formatCurrency(report.grossProfit)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                    {formatCurrency(report.operatingExpenses)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${
                      report.netIncome >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {formatCurrency(report.netIncome)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
  highlight = false,
}: {
  label: string;
  value: number;
  tone: "emerald" | "rose" | "amber";
  highlight?: boolean;
}) {
  const palette =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
      : tone === "rose"
        ? "border-rose-200 bg-rose-50/60 text-rose-900"
        : "border-amber-200 bg-amber-50/60 text-amber-900";
  return (
    <div
      className={`rounded-md border p-3 ${palette} ${
        highlight ? "ring-1 ring-emerald-200 shadow-sm" : ""
      }`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {label}
      </p>
      <p className="mt-1 font-display text-lg font-extrabold tracking-tight">
        {formatCurrency(value)}
      </p>
    </div>
  );
}
