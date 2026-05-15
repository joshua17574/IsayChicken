import { Pencil, Plus, Package } from "lucide-react";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Boxes } from "lucide-react";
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
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { formatCurrency } from "@/lib/utils";
import { listCategories } from "@/server/categories";
import { listProducts } from "@/server/products";
import { getSettings } from "@/server/settings";

export const dynamic = "force-dynamic";

export default async function ProductsPage() {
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
  const [products, categories, settings] = await Promise.all([
    listProducts(),
    listCategories(),
    getSettings(),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Products"
        description="Manage your menu items, prices, and availability."
        icon={<Package className="h-6 w-6" />}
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

      <Card>
        <CardContent className="p-0">
          {products.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title="No products yet"
              description='Click "New product" to add your first menu item.'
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
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-brand-50">
                          {p.imageUrl ? (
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
