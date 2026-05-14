import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  ClipboardList,
  PackagePlus,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatCard } from "@/components/dashboard/stat-card";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { isDbConfigured } from "@/lib/mongodb";
import { ORDER_TYPE_LABELS } from "@/lib/constants";
import { formatCurrency, formatDate } from "@/lib/utils";
import { listLowStockProducts } from "@/server/inventory";
import { listOrders, todayOrderStats } from "@/server/orders";
import {
  getSalesByDay,
  getSalesSummary,
  todayQuickStats,
} from "@/server/reports";
import { endOfDay, startOfDay } from "@/lib/utils";

function DbWarning() {
  return (
    <Card className="border-amber-200 bg-amber-50">
      <CardContent className="flex items-start gap-3 p-6">
        <AlertTriangle className="h-5 w-5 text-amber-600" />
        <div className="text-sm text-amber-900">
          <p className="font-semibold">Database not configured</p>
          <p>
            Set <code className="font-mono">MONGODB_URI</code> in your
            <code className="font-mono"> .env.local</code> file and run
            <code className="font-mono"> npm run seed</code> to load sample
            data.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <DbWarning />
      </div>
    );
  }

  const [
    todayStats,
    todaySalesSummary,
    lowStock,
    recentOrders,
    salesByDay,
  ] = await Promise.all([
    todayOrderStats(),
    todayQuickStats(),
    listLowStockProducts(),
    listOrders({ limit: 6 }),
    getSalesByDay({
      from: startOfDay(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)),
      to: endOfDay(),
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Sales Today"
          value={formatCurrency(todayStats.totalRevenue)}
          icon={Wallet}
          hint={`${todaySalesSummary.totalOrders} orders today`}
        />
        <StatCard
          label="Orders Today"
          value={todayStats.totalOrders}
          icon={ShoppingCart}
          accent="amber"
        />
        <StatCard
          label="Pending Orders"
          value={todayStats.pendingOrders}
          icon={ClipboardList}
          accent="rose"
          hint="Pending or preparing"
        />
        <StatCard
          label="Low-stock Items"
          value={lowStock.length}
          icon={Boxes}
          accent="blue"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Last 7 days sales</CardTitle>
              <p className="text-sm text-muted-foreground">
                Daily revenue trend
              </p>
            </div>
            <Badge variant="secondary" className="gap-1">
              <TrendingUp className="h-3 w-3" /> Live
            </Badge>
          </CardHeader>
          <CardContent>
            <SalesChart data={salesByDay} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Best sellers (today)</CardTitle>
            <p className="text-sm text-muted-foreground">
              Top items by quantity sold
            </p>
          </CardHeader>
          <CardContent>
            {todaySalesSummary.bestSellers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No sales recorded today yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {todaySalesSummary.bestSellers.slice(0, 6).map((p, i) => (
                  <li
                    key={p.name + i}
                    className="flex items-center justify-between rounded-lg bg-brand-50/60 px-3 py-2"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-xs font-semibold text-white">
                        {i + 1}
                      </span>
                      <div>
                        <p className="text-sm font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.qty} sold
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-brand-700">
                      {formatCurrency(p.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent transactions</CardTitle>
              <p className="text-sm text-muted-foreground">
                Latest 6 orders across the store
              </p>
            </div>
            <Link href="/orders">
              <Button variant="outline" size="sm">
                View all
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentOrders.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground">
                No orders yet. Create one from the POS to get started.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOrders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs">
                        {o.orderNumber}
                      </TableCell>
                      <TableCell>{o.customerName || "Walk-in"}</TableCell>
                      <TableCell>
                        <Badge variant="muted">
                          {ORDER_TYPE_LABELS[o.orderType]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={o.status} />
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(o.total)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(o.createdAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low-stock alerts</CardTitle>
            <p className="text-sm text-muted-foreground">
              Items at or below the alert threshold
            </p>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                All products are well stocked.
              </p>
            ) : (
              <ul className="space-y-3">
                {lowStock.slice(0, 6).map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Alert at {p.lowStockAlert}
                      </p>
                    </div>
                    <Badge variant="warning">{p.stock} left</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PageHeader() {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-brand-800">
          Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          A snapshot of today's performance at Isay Fried Chicken.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/pos">
          <Button size="lg">
            <ShoppingCart className="h-4 w-4" /> New Order
          </Button>
        </Link>
        <Link href="/products">
          <Button variant="outline" size="lg">
            <PackagePlus className="h-4 w-4" /> Add Product
          </Button>
        </Link>
        <Link href="/inventory">
          <Button variant="outline" size="lg">
            <Boxes className="h-4 w-4" /> Inventory
          </Button>
        </Link>
        <Link href="/reports">
          <Button variant="outline" size="lg">
            <BarChart3 className="h-4 w-4" /> Reports
          </Button>
        </Link>
      </div>
    </div>
  );
}
