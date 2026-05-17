import { CalendarRange, Inbox } from "lucide-react";

import { BUSINESS } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import type { ProductsProfitReport } from "@/server/profit";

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

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function ProductsProfitReportView({
  startDate,
  endDate,
  report,
}: {
  startDate: string;
  endDate: string;
  report: ProductsProfitReport | null;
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
              generate the report.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!report || report.rows.length === 0) {
    return (
      <div className="printable rounded-lg border border-slate-200 bg-white shadow-sm">
        <ReportHeader
          title="Products Profit Report"
          startDate={startDate}
          endDate={endDate}
        />
        <div className="p-6">
          <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50/60 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-500">
              <Inbox className="h-6 w-6" />
            </span>
            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900">
                No data in this period
              </p>
              <p className="text-sm text-slate-600">
                No product sales were recorded between the selected dates.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="printable rounded-lg border border-slate-200 bg-white shadow-sm">
      <ReportHeader
        title="Products Profit Report"
        startDate={startDate}
        endDate={endDate}
      />

      <div className="p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <SummaryCard
            label="Total Revenue"
            value={formatCurrency(report.totalRevenue)}
            tone="emerald"
          />
          <SummaryCard
            label="Cost of Goods"
            value={formatCurrency(report.totalCost)}
            tone="rose"
          />
          <SummaryCard
            label="Net Profit"
            value={formatCurrency(report.netProfit)}
            tone={report.netProfit >= 0 ? "emerald" : "rose"}
            highlight
          />
          <SummaryCard
            label="Margin"
            value={formatPercent(report.marginPercent)}
            tone={report.marginPercent >= 0 ? "emerald" : "rose"}
          />
        </div>

        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Product</th>
                <th className="px-3 py-2 font-semibold">Category</th>
                <th className="px-3 py-2 text-right font-semibold">Qty</th>
                <th className="px-3 py-2 text-right font-semibold">
                  Unit Cost
                </th>
                <th className="px-3 py-2 text-right font-semibold">Revenue</th>
                <th className="px-3 py-2 text-right font-semibold">
                  Cost of Goods
                </th>
                <th className="px-3 py-2 text-right font-semibold">Profit</th>
                <th className="px-3 py-2 text-right font-semibold">Margin</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr
                  key={`${row.productId ?? "x"}-${row.productName}`}
                  className="border-t border-slate-100"
                >
                  <td className="px-3 py-2 text-slate-900">{row.productName}</td>
                  <td className="px-3 py-2 text-slate-700">{row.category}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {row.quantitySold.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatCurrency(row.unitCost)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatCurrency(row.revenue)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatCurrency(row.costOfGoods)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono tabular-nums font-semibold ${
                      row.profit >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatCurrency(row.profit)}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono tabular-nums ${
                      row.marginPercent >= 0
                        ? "text-emerald-700"
                        : "text-rose-700"
                    }`}
                  >
                    {formatPercent(row.marginPercent)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-300 bg-slate-50/70 text-sm">
                <td className="px-3 py-2 font-semibold text-slate-900" colSpan={4}>
                  Totals
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                  {formatCurrency(report.totalRevenue)}
                </td>
                <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold">
                  {formatCurrency(report.totalCost)}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${
                    report.netProfit >= 0 ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {formatCurrency(report.netProfit)}
                </td>
                <td
                  className={`px-3 py-2 text-right font-mono tabular-nums font-bold ${
                    report.marginPercent >= 0
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {formatPercent(report.marginPercent)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportHeader({
  title,
  startDate,
  endDate,
}: {
  title: string;
  startDate: string;
  endDate: string;
}) {
  return (
    <>
      <div className="hidden flex-col items-center gap-1 border-b border-slate-200 px-6 py-4 text-center print:flex">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {BUSINESS.name}
        </h1>
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          {title}
        </p>
        <p className="text-xs text-slate-600">
          {formatDate(startDate)} &mdash; {formatDate(endDate)}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
        <strong className="text-sm font-semibold text-slate-900">{title}</strong>
        <span className="text-xs text-slate-500">
          {formatDate(startDate)} &mdash; {formatDate(endDate)}
        </span>
      </div>
    </>
  );
}

function SummaryCard({
  label,
  value,
  tone,
  highlight = false,
}: {
  label: string;
  value: string;
  tone: "emerald" | "rose";
  highlight?: boolean;
}) {
  const palette =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50/60 text-emerald-900"
      : "border-rose-200 bg-rose-50/60 text-rose-900";
  return (
    <div
      className={`rounded-md border p-3 ${palette} ${
        highlight ? "shadow-sm" : ""
      }`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">
        {label}
      </p>
      <p className="mt-1 font-display text-lg font-extrabold tracking-tight">
        {value}
      </p>
    </div>
  );
}
