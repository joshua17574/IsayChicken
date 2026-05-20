import { Plus, Printer, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BodegaProductFilters } from "@/components/products/bodega-product-filters";
import { BodegaProductsTable } from "@/components/products/bodega-products-table";
import { ProductForm } from "@/components/products/product-form";
import { ProductPagination } from "@/components/products/product-pagination";
import { canAccess, getCurrentUser } from "@/lib/auth";
import type { ProductType } from "@/lib/constants";
import { isDbConfigured } from "@/lib/mongodb";
import { listCategories } from "@/server/categories";
import {
  listProductCategoryNames,
  listProductsPaged,
} from "@/server/products";
import { getSettings } from "@/server/settings";

const BODEGA_TYPES: ProductType[] = ["raw", "supply"];

export const dynamic = "force-dynamic";

export default async function BodegaProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Catalog"
          title="Bodega Products"
          icon={<ShoppingBasket className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage bodega products.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const search = params.product_name ?? "";
  const category = params.category_id ?? "";
  const pageNum = Math.max(1, Number(params.page ?? "1") || 1);
  const limit = Math.max(1, Number(params.limit ?? "100") || 100);

  const [list, categoryNames, categories, settings] = await Promise.all([
    listProductsPaged({ category, search, page: pageNum, limit, productTypes: BODEGA_TYPES }),
    listProductCategoryNames(BODEGA_TYPES),
    listCategories(),
    getSettings(),
  ]);

  const printParams = new URLSearchParams();
  if (search) printParams.set("product_name", search);
  if (category) printParams.set("category_id", category);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Bodega Products"
        description="Manage your bodega product catalog."
        icon={<ShoppingBasket className="h-6 w-6" />}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/products/bodega/print?${printParams.toString()}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" type="button">
                <Printer className="h-4 w-4" /> Print
              </Button>
            </Link>
            <ProductForm
              categories={categories}
              defaultLowStockAlert={settings.lowStockDefault}
              allowedProductTypes={BODEGA_TYPES}
              trigger={
                <Button type="button">
                  <Plus className="h-4 w-4" /> Add Product
                </Button>
              }
            />
          </div>
        }
      />

      <BodegaProductFilters
        categories={categoryNames}
        search={search}
        category={category}
        limit={limit}
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">All Bodega Products</CardTitle>
          <span className="text-xs text-muted-foreground">
            {list.items.length} product{list.items.length !== 1 && "s"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <BodegaProductsTable
            products={list.items}
            categories={categories}
            defaultLowStockAlert={settings.lowStockDefault}
          />
          <ProductPagination
            page={list.page}
            totalPages={list.totalPages}
            searchParams={params}
            basePath="/products/bodega"
          />
        </CardContent>
      </Card>
    </div>
  );
}
