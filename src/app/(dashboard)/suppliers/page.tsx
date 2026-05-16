import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { SupplierFilters } from "@/components/suppliers/supplier-filters";
import { SupplierForm } from "@/components/suppliers/supplier-form";
import { SupplierPagination } from "@/components/suppliers/supplier-pagination";
import { SuppliersTable } from "@/components/suppliers/suppliers-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listSupplierNames, listSuppliersPaged } from "@/server/suppliers";

export const dynamic = "force-dynamic";

export default async function SuppliersPage({
  searchParams,
}: {
  searchParams: { name?: string; page?: string; limit?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="p-3">
        <h2 className="mb-3 text-2xl font-bold text-slate-900">Suppliers</h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to manage suppliers.
        </div>
      </div>
    );
  }

  const name = (searchParams.name ?? "").trim();
  const page = Number(searchParams.page) || 1;
  const limit = Number(searchParams.limit) || 10;

  const [{ items, page: currentPage, totalPages, limit: currentLimit }, names] =
    await Promise.all([
      listSuppliersPaged({ name, page, limit }),
      listSupplierNames(),
    ]);

  return (
    <div className="p-3">
      <h2 className="mb-3 text-2xl font-bold text-slate-900">Suppliers</h2>

      <SupplierFilters
        names={names}
        currentName={name}
        currentLimit={currentLimit}
      />

      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h5 className="text-base font-semibold text-slate-900">
            All Supplier Info
          </h5>
          <SupplierForm
            trigger={
              <button
                type="button"
                className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" /> Add New
              </button>
            }
          />
        </div>
        <div className="p-4">
          <SuppliersTable suppliers={items} />
          <SupplierPagination page={currentPage} totalPages={totalPages} />
        </div>
      </div>
    </div>
  );
}
