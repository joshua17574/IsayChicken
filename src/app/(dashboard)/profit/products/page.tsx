import { BarChart3 } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { ProfitDateFilters } from "@/components/profit/profit-date-filters";
import { ProfitReportPlaceholder } from "@/components/profit/profit-report-placeholder";
import { Card, CardContent } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";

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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Products Profit Report"
        description="Analyze product profit over a selected date range."
        icon={<BarChart3 className="h-6 w-6" />}
      />

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 shadow-soft no-print">
            <strong>Instruction:</strong> Please select a <b>Start Date</b> and
            an <b>End Date</b> then click{" "}
            <span className="rounded-md bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
              Filter
            </span>{" "}
            to view the report.
          </div>

          <ProfitDateFilters
            basePath="/profit/products"
            startDate={startDate}
            endDate={endDate}
          />

          <ProfitReportPlaceholder
            title="Products Profit Report"
            startDate={startDate}
            endDate={endDate}
          />
        </CardContent>
      </Card>
    </div>
  );
}
