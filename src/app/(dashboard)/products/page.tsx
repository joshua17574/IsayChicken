import { Plus, Printer } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { ProductFilters } from "@/components/products/product-filters";
import { ProductForm } from "@/components/products/product-form";
import { ProductPagination } from "@/components/products/product-pagination";
import { ProductsTable } from "@/components/products/products-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCategories } from "@/server/categories";
import {
  listProductCategoryNames,
  listProductsPaged,
} from "@/server/products";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage products.
      </div>
    );
  }

  const params = await searchParams;
  const category = params.category ?? "";
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "10") || 10);

  const [list, categoryNames, categories, settings] = await Promise.all([
    listProductsPaged({ category, page: pageNum, limit }),
    listProductCategoryNames(),
    listCategories(),
    getSettings(),
  ]);

  const printParams = new URLSearchParams();
  if (category) printParams.set("category", category);

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
        Product List
      </h2>

      <ProductFilters
        categories={categoryNames}
        category={category}
        limit={limit}
      />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <h5 className="text-base font-semibold text-slate-900">
            All Product Info
          </h5>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/products/print?${printParams.toString()}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md bg-slate-500 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-600"
            >
              <Printer className="h-4 w-4" /> Print
            </Link>
            <ProductForm
              categories={categories}
              defaultLowStockAlert={settings.lowStockDefault}
              trigger={
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add Product
                </Button>
              }
            />
          </div>
        </div>

        <div className="p-4">
          <ProductsTable
            products={list.items}
            categories={categories}
            defaultLowStockAlert={settings.lowStockDefault}
          />
          <ProductPagination
            page={list.page}
            totalPages={list.totalPages}
            searchParams={params}
            basePath="/products"
          />
        </div>
      </div>
    </div>
  );
}
