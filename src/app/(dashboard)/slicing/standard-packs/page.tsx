import { PackageOpen, Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { SlicePagination } from "@/components/slicing/slice-pagination";
import { StandardPackFilters } from "@/components/slicing/standard-pack-filters";
import { StandardPackForm } from "@/components/slicing/standard-pack-form";
import { StandardPacksTable } from "@/components/slicing/standard-packs-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listAvailableProducts } from "@/server/products";
import {
  listStandardPackSizeTypes,
  listStandardPacksPaged,
} from "@/server/slicing";

export const dynamic = "force-dynamic";

export default async function StandardPacksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Standard PCS & Packs"
          icon={<PackageOpen className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage standard packing.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const chickenSizeType = (params.size_type ?? "").trim();
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "10") || 10);

  const canManage = canAccess(user.role, ["admin", "manager"]);

  const [list, sizeTypes, products] = await Promise.all([
    listStandardPacksPaged({ chickenSizeType, page: pageNum, limit }),
    listStandardPackSizeTypes(),
    listAvailableProducts(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Standard PCS & Packs"
        description="Define standard piece counts and packing sizes."
        icon={<PackageOpen className="h-6 w-6" />}
        actions={
          canManage ? (
            <StandardPackForm
              products={products}
              trigger={
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add New
                </Button>
              }
            />
          ) : undefined
        }
      />

      <StandardPackFilters
        chickenSizeType={chickenSizeType}
        limit={limit}
        sizeTypes={sizeTypes}
      />

      <Card>
        <CardHeader className="border-b py-4">
          <CardTitle className="text-sm">Standard Packing</CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <StandardPacksTable
            packs={list.items}
            products={products}
            canManage={canManage}
            startIndex={(list.page - 1) * list.limit}
          />
          <SlicePagination
            basePath="/slicing/standard-packs"
            page={list.page}
            totalPages={list.totalPages}
          />
        </CardContent>
      </Card>
    </div>
  );
}
