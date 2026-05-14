import { Pencil, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { listProducts } from "@/server/products";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage products.
      </div>
    );
  }
  const [products, categories, settings] = await Promise.all([
    listProducts(),
    listCategories(),
    getSettings(),
  ]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-800">
            Products
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your menu items, prices, and availability.
          </p>
        </div>
        <ProductForm
          categories={categories}
          defaultLowStockAlert={settings.lowStockDefault}
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> New product
            </Button>
          }
        />
      </div>

      <Card>
        <CardContent className="p-0">
          {products.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              No products yet. Click "New product" to add your first menu item.
            </div>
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
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-brand-50">
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-lg">🍗</span>
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{p.name}</p>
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
                      <Badge
                        variant={
                          p.stock <= p.lowStockAlert ? "warning" : "muted"
                        }
                      >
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
                            <Button variant="ghost" size="sm">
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
        </CardContent>
      </Card>
    </div>
  );
}
