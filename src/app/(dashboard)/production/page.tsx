import { Factory, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { ProductionRunsFilters } from "@/components/production/production-runs-filters";
import { ProductionRunsTable } from "@/components/production/production-runs-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { formatCurrency } from "@/lib/utils";
import { listProductionRuns } from "@/server/productionRuns";

export const dynamic = "force-dynamic";

export default async function ProductionRunsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "kitchen"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Production"
          title="Production Runs"
          icon={<Factory className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to track production runs.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const search = (params.search ?? "").trim();
  const startDate = (params.startDate ?? "").trim();
  const endDate = (params.endDate ?? "").trim();
  const canDelete = canAccess(user.role, ["admin", "manager"]);

  const result = await listProductionRuns({ search, startDate, endDate });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Production"
        title="Production Runs"
        description="Record actual ingredient consumption + yields each time you execute a recipe."
        icon={<Factory className="h-6 w-6" />}
        actions={
          <Button asChild>
            <Link href="/production/new">
              <Plus className="h-4 w-4" /> Record Run
            </Link>
          </Button>
        }
      />

      <ProductionRunsFilters
        search={search}
        startDate={startDate}
        endDate={endDate}
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Runs
            </p>
            <p className="text-2xl font-bold">{result.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Total cost
            </p>
            <p className="text-2xl font-bold">
              {formatCurrency(result.totalCost)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Total yield
            </p>
            <p className="text-2xl font-bold">
              {result.totalYield.toLocaleString()}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">Production Runs</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <ProductionRunsTable rows={result.items} canDelete={canDelete} />
        </CardContent>
      </Card>
    </div>
  );
}
