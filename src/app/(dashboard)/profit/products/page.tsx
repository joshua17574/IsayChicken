import { redirect } from "next/navigation";

import { ProductsProfitReportView } from "@/components/profit/products-profit-report";
import { ProfitDateFilters } from "@/components/profit/profit-date-filters";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { getProductsProfitReport } from "@/server/profit";

export const dynamic = "force-dynamic";

export default async function ProductsProfitPage({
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

  const dbReady = await isDbConfigured();
  const hasRange = Boolean(startDate && endDate);
  const report =
    dbReady && hasRange
      ? await getProductsProfitReport({ startDate, endDate })
      : null;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900 no-print">
        Products Profit Report
      </h2>

      <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 shadow-sm no-print">
        <strong>Instruction:</strong> Please select a <b>Start Date</b> and an{" "}
        <b>End Date</b> then click{" "}
        <span className="rounded-md bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">
          Filter
        </span>{" "}
        to view the report.
      </div>

      <ProfitDateFilters
        basePath="/profit/products"
        startDate={startDate}
        endDate={endDate}
      />

      {!dbReady && hasRange ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm no-print">
          MongoDB is not configured yet — the report will appear once the
          database is connected.
        </div>
      ) : (
        <ProductsProfitReportView
          startDate={startDate}
          endDate={endDate}
          report={report}
        />
      )}
    </div>
  );
}
