import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { SlicePagination } from "@/components/slicing/slice-pagination";
import { StandardPackFilters } from "@/components/slicing/standard-pack-filters";
import { StandardPackForm } from "@/components/slicing/standard-pack-form";
import { StandardPacksTable } from "@/components/slicing/standard-packs-table";
import { Button } from "@/components/ui/button";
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
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Standard PCS &amp; Packs
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Standard PCS &amp; Packs
        </h2>
        {canManage ? (
          <StandardPackForm
            products={products}
            trigger={
              <Button type="button">
                <Plus className="h-4 w-4" /> Add New
              </Button>
            }
          />
        ) : null}
      </div>

      <StandardPackFilters
        chickenSizeType={chickenSizeType}
        limit={limit}
        sizeTypes={sizeTypes}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Standard Packing
          </strong>
        </div>
        <div className="p-4">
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
        </div>
      </div>
    </div>
  );
}
