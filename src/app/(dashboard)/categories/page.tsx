import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { CategoriesTable } from "@/components/categories/categories-table";
import { CategoryFilters } from "@/components/categories/category-filters";
import { CategoryForm } from "@/components/categories/category-form";
import { CategoryPagination } from "@/components/categories/category-pagination";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCategoriesPaged, listCategoryNames } from "@/server/categories";

export const dynamic = "force-dynamic";

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: { name?: string; page?: string; limit?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="p-3">
        <h2 className="mb-3 text-2xl font-bold text-slate-900">Categories</h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to manage categories.
        </div>
      </div>
    );
  }

  const name = (searchParams.name ?? "").trim();
  const page = Number(searchParams.page) || 1;
  const limit = Number(searchParams.limit) || 10;

  const [{ items, page: currentPage, totalPages, limit: currentLimit }, names] =
    await Promise.all([
      listCategoriesPaged({ name, page, limit }),
      listCategoryNames(),
    ]);

  return (
    <div className="p-3">
      <h2 className="mb-3 text-2xl font-bold text-slate-900">Categories</h2>

      <CategoryFilters
        names={names}
        currentName={name}
        currentLimit={currentLimit}
      />

      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h5 className="text-base font-semibold text-slate-900">
            All Category Info
          </h5>
          <CategoryForm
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
          <CategoriesTable categories={items} />
          <CategoryPagination page={currentPage} totalPages={totalPages} />
        </div>
      </div>
    </div>
  );
}
