import { Boxes, PackagePlus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AdjustStockForm } from "@/components/inventory/adjust-stock-form";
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
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-brand-800">
          Inventory
        </h1>
        <p className="text-sm text-muted-foreground">
          Track stock movement and keep your menu well stocked.
        </p>
      </div>

      {lowStock.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Boxes className="h-4 w-4 text-amber-700" />
              {lowStock.length} item{lowStock.length === 1 ? "" : "s"} low on
              stock
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lowStock.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border bg-white px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.stock} left · alert at {p.lowStockAlert}
                  </p>
                </div>
                <AdjustStockForm
                  product={p}
                  trigger={
                    <Button size="sm" variant="outline">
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
          <CardTitle>Stock levels</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Stock</TableHead>
                <TableHead className="text-right">Alert</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-sm text-muted-foreground">
                    No products yet.
                  </TableCell>
                </TableRow>
              ) : (
                products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>
                      <Badge variant="muted">{p.category}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {p.stock}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {p.lowStockAlert}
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
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent inventory activity</CardTitle>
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
