import { CalendarRange, Inbox } from "lucide-react";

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

export function ProfitReportPlaceholder({
  title,
  startDate,
  endDate,
}: {
  title: string;
  startDate: string;
  endDate: string;
}) {
  const hasRange = Boolean(startDate && endDate);

  if (!hasRange) {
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

  return (
    <div className="printable rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="hidden flex-col items-center gap-1 border-b border-slate-200 px-6 py-4 text-center print:flex">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          ISAY Fried Chicken
        </h1>
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-700">
          {title}
        </p>
        <p className="text-xs text-slate-600">
          {formatDate(startDate)} &mdash; {formatDate(endDate)}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
        <strong className="text-sm font-semibold text-slate-900">
          {title}
        </strong>
        <span className="text-xs text-slate-500">
          {formatDate(startDate)} &mdash; {formatDate(endDate)}
        </span>
      </div>

      <div className="p-6">
        <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50/60 py-12 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-500">
            <Inbox className="h-6 w-6" />
          </span>
          <div className="space-y-1">
            <p className="text-base font-semibold text-slate-900">
              No data available
            </p>
            <p className="text-sm text-slate-600">
              The report will populate once sales and cost data are wired up to
              this section.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
