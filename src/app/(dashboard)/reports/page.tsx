import {
  Banknote,
  Download,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";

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
import { SalesChart } from "@/components/dashboard/sales-chart";
import { StatCard } from "@/components/dashboard/stat-card";
import { RangeFilter } from "@/components/reports/range-filter";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderType,
  type PaymentMethod,
} from "@/lib/constants";
import { isDbConfigured } from "@/lib/mongodb";
import { endOfDay, formatCurrency, startOfDay } from "@/lib/utils";
import { getSalesByDay, getSalesSummary } from "@/server/reports";

export const dynamic = "force-dynamic";

function resolveRange(range: string): { from: Date; to: Date; label: string } {
  const now = new Date();
  switch (range) {
    case "yesterday": {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return {
        from: startOfDay(y),
        to: endOfDay(y),
        label: "Yesterday",
      };
    }
    case "30d":
      return {
        from: startOfDay(new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000)),
        to: endOfDay(now),
        label: "Last 30 days",
      };
    case "month": {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      return {
        from: startOfDay(first),
        to: endOfDay(now),
        label: "This month",
      };
    }
    case "today":
      return { from: startOfDay(now), to: endOfDay(now), label: "Today" };
    case "7d":
    default:
      return {
        from: startOfDay(new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000)),
        to: endOfDay(now),
        label: "Last 7 days",
      };
  }
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: { range?: string };
}) {
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to view reports.
      </div>
    );
  }
  const range = searchParams.range || "7d";
  const { from, to, label } = resolveRange(range);
  const [summary, byDay] = await Promise.all([
    getSalesSummary({ from, to }),
    getSalesByDay({ from, to }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-800">
            Reports & analytics
          </h1>
          <p className="text-sm text-muted-foreground">
            Sales performance for <strong>{label}</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a
              href={`/api/reports/export?from=${encodeURIComponent(
                from.toISOString(),
              )}&to=${encodeURIComponent(to.toISOString())}`}
            >
              <Download className="h-4 w-4" /> Export CSV
            </a>
          </Button>
          <RangeFilter current={range} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total revenue"
          value={formatCurrency(summary.totalRevenue)}
          icon={Wallet}
        />
        <StatCard
          label="Profit"
          value={formatCurrency(summary.profit)}
          icon={TrendingUp}
          accent="amber"
        />
        <StatCard
          label="Orders"
          value={summary.totalOrders}
          icon={ShoppingBag}
          accent="blue"
        />
        <StatCard
          label="Average order"
          value={formatCurrency(summary.averageOrderValue)}
          icon={Receipt}
          accent="rose"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily sales</CardTitle>
        </CardHeader>
        <CardContent>
          <SalesChart data={byDay} />
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Banknote className="h-4 w-4" /> Sales by payment method
            </CardTitle>
          </CardHeader>
          <CardContent>
            {Object.keys(summary.byPayment).length === 0 ? (
              <p className="text-sm text-muted-foreground">No sales yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(summary.byPayment).map(([m, total]) => (
                    <TableRow key={m}>
                      <TableCell>
                        <Badge variant="muted">
                          {PAYMENT_METHOD_LABELS[m as PaymentMethod] ?? m}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(total)}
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
            <CardTitle>Sales by order type</CardTitle>
          </CardHeader>
          <CardContent>
            {Object.keys(summary.byOrderType).length === 0 ? (
              <p className="text-sm text-muted-foreground">No sales yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(summary.byOrderType).map(([t, total]) => (
                    <TableRow key={t}>
                      <TableCell>
                        <Badge variant="secondary">
                          {ORDER_TYPE_LABELS[t as OrderType] ?? t}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Best sellers</CardTitle>
        </CardHeader>
        <CardContent>
          {summary.bestSellers.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sales yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summary.bestSellers.map((p) => (
                  <TableRow key={p.name}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-right">{p.qty}</TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(p.revenue)}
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
