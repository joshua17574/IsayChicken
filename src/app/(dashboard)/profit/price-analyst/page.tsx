import { redirect } from "next/navigation";

import { PriceAnalystReportView } from "@/components/profit/price-analyst-report";
import { ProfitDateFilters } from "@/components/profit/profit-date-filters";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { getPriceAnalystReport } from "@/server/profit";

export const revalidate = 60;

export default async function PriceAnalystPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  const startDate = (params.start ?? "").trim();
  const endDate = (params.end ?? "").trim();
  const targetMarkupPercent = Math.max(
    0,
    Number(params.markup ?? 30) || 30,
  );

  const dbReady = await isDbConfigured();
  const hasRange = Boolean(startDate && endDate);
  const report =
    dbReady && hasRange
      ? await getPriceAnalystReport({
          startDate,
          endDate,
          targetMarkupPercent,
        })
      : null;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900 no-print">
        Price Analyst
      </h2>

      <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 shadow-sm no-print">
        <strong>Instruction:</strong> Pick a date range to pull recent sales,
        then review each product&apos;s cost, current price, markup and a
        suggested price based on the target markup. Adjust the markup using
        the <code>?markup=</code> query parameter (default 30%).
      </div>

      <ProfitDateFilters
        basePath="/profit/price-analyst"
        startDate={startDate}
        endDate={endDate}
      />

      {!dbReady && hasRange ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm no-print">
          MongoDB is not configured yet — the analysis will appear once the
          database is connected.
        </div>
      ) : (
        <PriceAnalystReportView
          startDate={startDate}
          endDate={endDate}
          report={report}
        />
      )}
    </div>
  );
}
