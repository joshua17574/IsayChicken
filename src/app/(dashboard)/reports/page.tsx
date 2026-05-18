import { redirect } from "next/navigation";
import {
  Banknote,
  BarChart3,
  CalendarDays,
  Crown,
  Download,
  FileText,
  Receipt,
  Sparkles,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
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
import { PaymentBreakdown } from "@/components/dashboard/payment-breakdown";
import { RangeFilter } from "@/components/reports/range-filter";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderType,
  type PaymentMethod,
} from "@/lib/constants";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { endOfDay, formatCurrency, startOfDay } from "@/lib/utils";
import { getSalesByDay, getSalesSummary } from "@/server/reports";

export const revalidate = 60;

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
  searchParams: Promise<{ range?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager"])) redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to view reports.
      </div>
    );
  }
  const sp = await searchParams;
  const range = sp.range || "7d";
  const { from, to, label } = resolveRange(range);
  const [summary, byDay] = await Promise.all([
    getSalesSummary({ from, to }),
    getSalesByDay({ from, to }),
  ]);

  const topItem = summary.bestSellers[0];
  const peakDay = byDay.reduce<{ date: string; total: number } | null>(
    (best, d) => (best === null || d.total > best.total ? d : best),
    null,
  );
  const topPaymentEntry = Object.entries(summary.byPayment).sort(
    ([, a], [, b]) => b - a,
  )[0];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Reports & analytics"
        description={`Sales performance for ${label}.`}
        icon={<BarChart3 className="h-6 w-6" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <RangeFilter current={range} />
            <Button asChild variant="outline" size="sm">
              <a
                href={`/api/reports/export?from=${encodeURIComponent(
                  from.toISOString(),
                )}&to=${encodeURIComponent(to.toISOString())}`}
              >
                <Download className="h-4 w-4" /> Export CSV
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a
                href={`/api/reports/export?format=pdf&from=${encodeURIComponent(
                  from.toISOString(),
                )}&to=${encodeURIComponent(to.toISOString())}`}
              >
                <FileText className="h-4 w-4" /> Export PDF
              </a>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total revenue"
          value={formatCurrency(summary.totalRevenue)}
          icon={Wallet}
          accent="brand"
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
          accent="violet"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <InsightCard
          icon={Crown}
          tone="amber"
          eyebrow="Best seller"
          title={topItem?.name ?? "—"}
          subtitle={
            topItem ? `${topItem.qty} sold · ${formatCurrency(topItem.revenue)}` : "No sales yet"
          }
        />
        <InsightCard
          icon={CalendarDays}
          tone="brand"
          eyebrow="Peak day"
          title={peakDay ? peakDay.date : "—"}
          subtitle={
            peakDay ? formatCurrency(peakDay.total) : "No sales yet"
          }
        />
        <InsightCard
          icon={Sparkles}
          tone="blue"
          eyebrow="Top payment method"
          title={
            topPaymentEntry
              ? PAYMENT_METHOD_LABELS[topPaymentEntry[0] as PaymentMethod] ??
                topPaymentEntry[0]
              : "—"
          }
          subtitle={
            topPaymentEntry ? formatCurrency(topPaymentEntry[1]) : "No sales yet"
          }
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Daily sales</CardTitle>
          <p className="text-sm text-muted-foreground">
            Trend across the selected range
          </p>
        </CardHeader>
        <CardContent>
          {byDay.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No data"
              description="Sales will appear here as orders are placed."
            />
          ) : (
            <SalesChart data={byDay} />
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                <Banknote className="h-4 w-4" />
              </span>
              Sales by payment method
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              How customers paid for {label.toLowerCase()}
            </p>
          </CardHeader>
          <CardContent>
            <PaymentBreakdown
              data={Object.entries(summary.byPayment).map(
                ([key, value]) => ({
                  key,
                  label:
                    PAYMENT_METHOD_LABELS[key as PaymentMethod] ?? key,
                  value,
                }),
              )}
            />
          </CardContent>
        </Card>

        <Card className="hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-700">
                <ShoppingBag className="h-4 w-4" />
              </span>
              Sales by order type
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Dine-in vs. takeout vs. delivery for {label.toLowerCase()}
            </p>
          </CardHeader>
          <CardContent>
            {Object.keys(summary.byOrderType).length === 0 ? (
              <EmptyState
                icon={ShoppingBag}
                title="No sales yet"
                description="Order type breakdown appears here."
              />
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
          <p className="text-sm text-muted-foreground">
            Top items by quantity for {label.toLowerCase()}
          </p>
        </CardHeader>
        <CardContent>
          {summary.bestSellers.length === 0 ? (
            <EmptyState
              icon={Crown}
              title="No sales yet"
              description="Top items will appear once orders are placed."
            />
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

function InsightCard({
  icon: Icon,
  eyebrow,
  title,
  subtitle,
  tone,
}: {
  icon: typeof Crown;
  eyebrow: string;
  title: string;
  subtitle: string;
  tone: "brand" | "amber" | "blue";
}) {
  const toneMap = {
    brand: "bg-brand-50 text-brand-700",
    amber: "bg-amber-50 text-amber-700",
    blue: "bg-sky-50 text-sky-700",
  } as const;
  return (
    <Card className="border-slate-200">
      <CardContent className="flex items-start gap-3 p-5">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneMap[tone]}`}
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            {eyebrow}
          </p>
          <p className="truncate text-base font-bold text-slate-900">{title}</p>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </CardContent>
    </Card>
  );
}
