import { AlertTriangle, Boxes, CheckCircle2, PackagePlus } from "lucide-react";
import { redirect } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/dashboard/stat-card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdjustStockForm } from "@/components/inventory/adjust-stock-form";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { formatDate } from "@/lib/utils";
import { listInventoryLogs, listLowStockProducts } from "@/server/inventory";
import { listProducts } from "@/server/products";

export const dynamic = "force-dynamic";

const ACTION_VARIANT: Record<
  string,
  "default" | "secondary" | "destructive" | "warning" | "muted" | "success"
> = {
  "stock-in": "success",
  "stock-out": "warning",
  adjustment: "secondary",
  sale: "default",
  waste: "destructive",
  return: "muted",
};

export default async function InventoryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage inventory.
      </div>
    );
  }
  const [products, logs, lowStock] = await Promise.all([
    listProducts(),
    listInventoryLogs(50),
    listLowStockProducts(),
  ]);

  const totalItems = products.length;
  const outOfStock = products.filter((p) => p.stock <= 0).length;
  const healthy = products.filter((p) => p.stock > p.lowStockAlert).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Inventory"
        description="Track stock movement and keep your menu well stocked."
        icon={<Boxes className="h-6 w-6" />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total items"
          value={totalItems}
          icon={Boxes}
          accent="brand"
          hint="On your menu"
        />
        <StatCard
          label="Healthy stock"
          value={healthy}
          icon={CheckCircle2}
          accent="brand"
          hint="Above alert threshold"
        />
        <StatCard
          label="Low stock"
          value={lowStock.length}
          icon={AlertTriangle}
          accent="amber"
          hint="Plan a restock soon"
        />
        <StatCard
          label="Out of stock"
          value={outOfStock}
          icon={AlertTriangle}
          accent="rose"
          hint="Hidden from POS"
        />
      </div>

      {lowStock.length > 0 && (
        <Card className="border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-200 text-amber-800">
                <AlertTriangle className="h-4 w-4" />
              </span>
              {lowStock.length} item{lowStock.length === 1 ? "" : "s"} low on
              stock
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lowStock.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-white px-3 py-2 text-sm shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {p.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {p.stock} left · alert at {p.lowStockAlert}
                  </p>
                </div>
                <AdjustStockForm
                  product={p}
                  trigger={
                    <Button size="sm" variant="soft">
                      Restock
                    </Button>
                  }
                />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand-700">
              <Boxes className="h-4 w-4" />
            </span>
            Stock levels
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Visual capacity per product, sorted by category
          </p>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="w-[220px]">Stock level</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-sm text-muted-foreground">
                    No products yet.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((p) => {
                  const ceiling = Math.max(p.lowStockAlert * 4, p.stock, 1);
                  const pct = Math.min(100, (p.stock / ceiling) * 100);
                  const tone =
                    p.stock <= 0
                      ? "bg-rose-500"
                      : p.stock <= p.lowStockAlert
                      ? "bg-amber-500"
                      : "bg-brand-600";
                  return (
                    <TableRow
                      key={p.id}
                      className="transition-colors hover:bg-brand-50/30"
                    >
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>
                        <Badge variant="muted">{p.category}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-baseline justify-between text-xs">
                            <span className="font-semibold text-slate-900">
                              {p.stock}
                            </span>
                            <span className="text-muted-foreground">
                              alert {p.lowStockAlert}
                            </span>
                          </div>
                          <Progress value={pct} indicatorClassName={tone} />
                        </div>
                      </TableCell>
                      <TableCell>
                        {p.stock <= 0 ? (
                          <Badge variant="destructive">Out of stock</Badge>
                        ) : p.stock <= p.lowStockAlert ? (
                          <Badge variant="warning">Low</Badge>
                        ) : (
                          <Badge variant="success">In stock</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <AdjustStockForm
                            product={p}
                            trigger={
                              <Button variant="outline" size="sm">
                                <PackagePlus className="h-4 w-4" /> Adjust
                              </Button>
                            }
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-700">
              <PackagePlus className="h-4 w-4" />
            </span>
            Recent inventory activity
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Last 50 stock movements across the store
          </p>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Action</TableHead>
                <TableHead className="text-right">Quantity</TableHead>
                <TableHead className="text-right">Prev → New</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-sm text-muted-foreground">
                    No inventory activity yet.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDate(l.createdAt)}
                    </TableCell>
                    <TableCell className="font-medium">{l.productName}</TableCell>
                    <TableCell>
                      <Badge variant={ACTION_VARIANT[l.action] ?? "muted"}>
                        {l.action}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {l.quantity > 0 ? `+${l.quantity}` : l.quantity}
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {l.previousStock} → {l.newStock}
                    </TableCell>
                    <TableCell>{l.userName || "—"}</TableCell>
                    <TableCell className="max-w-[260px] truncate text-xs text-muted-foreground">
                      {l.reason || "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
