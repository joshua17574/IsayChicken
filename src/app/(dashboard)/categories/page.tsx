import { Plus, Tags } from "lucide-react";
import { redirect } from "next/navigation";

import { CategoriesTable } from "@/components/categories/categories-table";
import { CategoryFilters } from "@/components/categories/category-filters";
import { CategoryForm } from "@/components/categories/category-form";
import { CategoryPagination } from "@/components/categories/category-pagination";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCategoriesPaged, listCategoryNames } from "@/server/categories";

export const dynamic = "force-dynamic";

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Catalog"
          title="Categories"
          icon={<Tags className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage categories.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const name = (params.name ?? "").trim();
  const page = Number(params.page) || 1;
  const limit = Number(params.limit) || 10;

  const [{ items, page: currentPage, totalPages, limit: currentLimit }, names] =
    await Promise.all([
      listCategoriesPaged({ name, page, limit }),
      listCategoryNames(),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Categories"
        description="Organize products into logical groups."
        icon={<Tags className="h-6 w-6" />}
        actions={
          <CategoryForm
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> Add Category
              </Button>
            }
          />
        }
      />

      <CategoryFilters
        names={names}
        currentName={name}
        currentLimit={currentLimit}
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">All Category Info</CardTitle>
          <span className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? "category" : "categories"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <CategoriesTable categories={items} />
          <CategoryPagination page={currentPage} totalPages={totalPages} />
        </CardContent>
      </Card>
    </div>
  );
}
