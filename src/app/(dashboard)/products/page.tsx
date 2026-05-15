import { Boxes, Drumstick, Pencil, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { UrlSearch } from "@/components/ui/url-search";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ProductForm } from "@/components/products/product-form";
import { DeleteProductButton } from "@/components/products/delete-product-button";
import { isDbConfigured } from "@/lib/mongodb";
import { formatCurrency } from "@/lib/utils";
import { listCategories } from "@/server/categories";
import {
  listProductCategoryFacets,
  listProducts,
  type ProductSort,
} from "@/server/products";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

const ALLOWED_SORTS: ProductSort[] = [
  "name",
  "price-asc",
  "price-desc",
  "stock-asc",
  "stock-desc",
  "created-desc",
];

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: {
    q?: string;
    page?: string;
    pageSize?: string;
    category?: string;
    availability?: "all" | "available" | "hidden";
    stock?: "all" | "out" | "low" | "ok";
    sort?: string;
  };
}) {
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage products.
      </div>
    );
  }
  const page = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);
  const pageSize = Math.min(
    200,
    Math.max(10, Number.parseInt(searchParams.pageSize ?? "50", 10) || 50),
  );
  const sort = (ALLOWED_SORTS.includes(searchParams.sort as ProductSort)
    ? (searchParams.sort as ProductSort)
    : "name") as ProductSort;

  const [list, categories, settings, facets] = await Promise.all([
    listProducts({
      q: searchParams.q,
      category: searchParams.category,
      availability: searchParams.availability ?? "all",
      stock: searchParams.stock ?? "all",
      sort,
      page,
      pageSize,
    }),
    listCategories(),
    getSettings(),
    listProductCategoryFacets(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Products"
        description={`Manage your menu items, prices, and availability. ${list.total.toLocaleString()} total.`}
        actions={
          <ProductForm
            categories={categories}
            defaultLowStockAlert={settings.lowStockDefault}
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> New product
              </Button>
            }
          />
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <UrlSearch placeholder="Search products by name…" />
        <span className="text-xs text-muted-foreground">
          {facets.length} categor{facets.length === 1 ? "y" : "ies"}
        </span>
      </div>
      <Card>
        <CardContent className="p-0">
          {list.products.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title={searchParams.q ? "No matching products" : "No products yet"}
              description={
                searchParams.q
                  ? `No products match "${searchParams.q}".`
                  : 'Click "New product" to add your first menu item.'
              }
              className="m-6"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="product-thumb-fallback flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl ring-1 ring-brand-100">
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Drumstick className="h-5 w-5 -rotate-12 text-brand-700/80 drop-shadow-sm" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {p.name}
                          </p>
                          {p.description && (
                            <p className="line-clamp-1 text-xs text-muted-foreground">
                              {p.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="muted">{p.category}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(p.price)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {formatCurrency(p.cost)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={p.stock <= p.lowStockAlert ? "warning" : "muted"}>
                        {p.stock}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {p.available ? (
                        <Badge variant="success">Available</Badge>
                      ) : (
                        <Badge variant="muted">Hidden</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <ProductForm
                          product={p}
                          categories={categories}
                          defaultLowStockAlert={settings.lowStockDefault}
                          trigger={
                            <Button variant="ghost" size="sm" aria-label={`Edit ${p.name}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          }
                        />
                        <DeleteProductButton id={p.id} name={p.name} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <PaginationControls
            page={list.page}
            totalPages={list.totalPages}
            total={list.total}
            pageSize={list.pageSize}
          />
        </CardContent>
      </Card>
    </div>
  );
}
