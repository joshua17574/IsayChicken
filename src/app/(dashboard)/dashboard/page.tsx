import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Banknote,
  Boxes,
  ChefHat,
  ClipboardList,
  Drumstick,
  Flame,
  PackagePlus,
  Receipt,
  ShoppingCart,
  Sparkles,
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
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/dashboard/stat-card";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { PaymentBreakdown } from "@/components/dashboard/payment-breakdown";
import { OrderStatusBadge } from "@/components/orders/order-status-badge";
import { getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import {
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/constants";
import { cn, formatCurrency, formatDate } from "@/lib/utils";
import { listLowStockProducts } from "@/server/inventory";
import { listOrders, todayOrderStats } from "@/server/orders";
import {
  getSalesByDay,
  getSalesSummary,
  todayQuickStats,
} from "@/server/reports";
import { endOfDay, startOfDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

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

function Hero({
  name,
  todayTotal,
  todayOrders,
  pendingOrders,
}: {
  name: string;
  todayTotal: number;
  todayOrders: number;
  pendingOrders: number;
}) {
  const hour = new Date().getHours();
  const greeting =
    hour < 11 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return (
    <Card className="relative isolate overflow-hidden border-0 text-white shadow-soft-lg">
      <div className="brand-gradient absolute inset-0 animate-gradient-x" aria-hidden />
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(circle at 88% 0%, rgba(250,204,21,0.45), transparent 45%), radial-gradient(circle at 0% 100%, rgba(251,146,60,0.45), transparent 50%)",
        }}
        aria-hidden
      />
      {/* Floating drumstick icon */}
      <Drumstick
        aria-hidden
        className="absolute -right-6 -top-4 h-44 w-44 rotate-[18deg] text-white/10 animate-float"
      />
      <Drumstick
        aria-hidden
        className="absolute right-32 bottom-[-20px] h-24 w-24 -rotate-12 text-white/10 animate-float"
        style={{ animationDelay: "1.2s" }}
      />
      <CardContent className="relative grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/95 backdrop-blur">
            <Sparkles className="h-3 w-3" /> Welcome back
          </span>
          <h2 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {greeting},{" "}
            <span className="bg-gradient-to-r from-amber-200 via-yellow-100 to-orange-200 bg-clip-text text-transparent">
              {name.split(" ")[0] || "there"}.
            </span>
          </h2>
          <p className="max-w-xl text-sm text-white/85 sm:text-base">
            Here&rsquo;s how Isay Fried Chicken is doing today. You&rsquo;ve
            served{" "}
            <strong className="font-bold text-white">{todayOrders}</strong>{" "}
            order{todayOrders === 1 ? "" : "s"} for{" "}
            <strong className="font-bold text-white">
              {formatCurrency(todayTotal)}
            </strong>{" "}
            so far.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button asChild size="lg" variant="accent" className="rounded-xl">
              <Link href="/pos">
                <ShoppingCart className="h-4 w-4" /> New Order
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-xl border-white/30 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
            >
              <Link href="/reports">
                <BarChart3 className="h-4 w-4" /> View Reports
              </Link>
            </Button>
            {pendingOrders > 0 && (
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-xl border-white/30 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
              >
                <Link href="/kitchen">
                  <Flame className="h-4 w-4 text-amber-300" />
                  {pendingOrders} in kitchen
                </Link>
              </Button>
            )}
          </div>
        </div>
        <div className="hidden flex-col items-end gap-3 sm:flex">
          <div className="rounded-2xl border border-white/20 bg-white/10 p-5 shadow-inner-soft backdrop-blur-md">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
              Today&rsquo;s revenue
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold tracking-tight">
              {formatCurrency(todayTotal)}
            </p>
            <div className="mt-2 flex items-center gap-2 text-xs text-white/80">
              <span className="flex h-1.5 w-1.5 animate-pulse rounded-full bg-amber-300" />
              Across {todayOrders} order{todayOrders === 1 ? "" : "s"}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <Hero
          name={user?.name ?? "team"}
          todayTotal={0}
          todayOrders={0}
          pendingOrders={0}
        />
        <DbWarning />
      </div>
    );
  }

  const yesterdayFrom = startOfDay(
    new Date(Date.now() - 24 * 60 * 60 * 1000),
  );
  const yesterdayTo = endOfDay(new Date(Date.now() - 24 * 60 * 60 * 1000));

  const [
    todayStats,
    todaySalesSummary,
    yesterdaySalesSummary,
    lowStock,
    recentOrders,
    salesByDay,
  ] = await Promise.all([
    todayOrderStats(),
    todayQuickStats(),
    getSalesSummary({ from: yesterdayFrom, to: yesterdayTo }),
    listLowStockProducts(),
    listOrders({ limit: 6 }),
    getSalesByDay({
      from: startOfDay(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)),
      to: endOfDay(),
    }),
  ]);

  const aov = todaySalesSummary.averageOrderValue;

  function pctChange(today: number, yesterday: number): number | null {
    if (yesterday <= 0) return today > 0 ? 100 : null;
    return ((today - yesterday) / yesterday) * 100;
  }

  const revenueTrend = pctChange(
    todayStats.totalRevenue,
    yesterdaySalesSummary.totalRevenue,
  );
  const ordersTrend = pctChange(
    todayStats.totalOrders,
    yesterdaySalesSummary.totalOrders,
  );
  const aovTrend = pctChange(aov, yesterdaySalesSummary.averageOrderValue);

  const sparkRevenue = salesByDay.map((d) => d.total);
  const sparkOrders = salesByDay.map((_, i) =>
    Math.max(0, salesByDay[i].total > 0 ? 1 : 0),
  );

  return (
    <div className="space-y-6">
      <Hero
        name={user?.name ?? "team"}
        todayTotal={todayStats.totalRevenue}
        todayOrders={todayStats.totalOrders}
        pendingOrders={todayStats.pendingOrders}
      />

      <div className="grid gap-4 stagger sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Sales Today"
          value={formatCurrency(todayStats.totalRevenue)}
          icon={Wallet}
          accent="brand"
          trend={revenueTrend}
          trendLabel="vs yesterday"
          sparkline={sparkRevenue}
        />
        <StatCard
          label="Orders Today"
          value={todayStats.totalOrders}
          icon={Receipt}
          accent="amber"
          trend={ordersTrend}
          trendLabel="vs yesterday"
          sparkline={sparkOrders}
        />
        <StatCard
          label="Avg Order Value"
          value={formatCurrency(aov)}
          icon={TrendingUp}
          accent="violet"
          trend={aovTrend}
          trendLabel="vs yesterday"
        />
        <StatCard
          label="Kitchen Queue"
          value={todayStats.pendingOrders}
          icon={ChefHat}
          accent="rose"
          hint="Pending or preparing"
        />
        <StatCard
          label="Low Stock"
          value={lowStock.length}
          icon={Boxes}
          accent="blue"
          hint={
            lowStock.length === 0 ? "Inventory healthy" : "Needs restocking"
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 hover-lift">
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <TrendingUp className="h-4 w-4" />
                </span>
                Last 7 days sales
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Daily revenue trend across all completed orders
              </p>
            </div>
            <Badge
              variant="soft"
              className="gap-1 border-brand-200 bg-brand-50 text-brand-700"
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-500" />
              Live
            </Badge>
          </CardHeader>
          <CardContent>
            <SalesChart data={salesByDay} />
          </CardContent>
        </Card>
        <Card className="hover-lift">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <Sparkles className="h-4 w-4" />
              </span>
              Best sellers · today
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Top items by quantity sold
            </p>
          </CardHeader>
          <CardContent>
            {todaySalesSummary.bestSellers.length === 0 ? (
              <EmptyState
                icon={Sparkles}
                title="No sales yet today"
                description="Top items will appear once orders start coming in."
                tone="amber"
              />
            ) : (
              <ul className="space-y-2">
                {todaySalesSummary.bestSellers.slice(0, 6).map((p, i) => (
                  <li
                    key={p.name + i}
                    className="group flex items-center justify-between rounded-xl border border-transparent bg-slate-50/70 px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:border-brand-100 hover:bg-brand-50/60 hover:shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold shadow-sm ring-1",
                          i === 0
                            ? "bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 ring-amber-300/60"
                            : i === 1
                            ? "bg-gradient-to-br from-slate-200 to-slate-300 text-slate-800 ring-slate-300/60"
                            : i === 2
                            ? "bg-gradient-to-br from-orange-300 to-orange-400 text-orange-950 ring-orange-300/60"
                            : "bg-gradient-to-br from-brand-500 to-brand-600 text-white ring-brand-400/40",
                        )}
                      >
                        {i + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {p.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {p.qty} sold
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-brand-700">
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
        <Card className="hover-lift lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Banknote className="h-4 w-4" />
                </span>
                Payment mix today
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Revenue share by tender across today&apos;s orders
              </p>
            </div>
          </CardHeader>
          <CardContent>
            <PaymentBreakdown
              data={Object.entries(todaySalesSummary.byPayment).map(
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
        <Card className="hover-lift border-amber-100 lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <AlertTriangle className="h-4 w-4" />
              </span>
              Low-stock alerts
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Items at or below the alert threshold
            </p>
          </CardHeader>
          <CardContent>
            {lowStock.length === 0 ? (
              <EmptyState
                icon={Boxes}
                title="All stocked up"
                description="No items are below their alert threshold."
              />
            ) : (
              <ul className="space-y-2">
                {lowStock.slice(0, 6).map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {p.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Alert at {p.lowStockAlert}
                      </p>
                    </div>
                    <Badge
                      variant="warning"
                      className="bg-amber-500/95 text-white shadow"
                    >
                      {p.stock} left
                    </Badge>
                  </li>
                ))}
                {lowStock.length > 6 && (
                  <li>
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="w-full justify-center"
                    >
                      <Link href="/inventory">
                        View all {lowStock.length} items
                      </Link>
                    </Button>
                  </li>
                )}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="hover-lift">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                <Receipt className="h-4 w-4" />
              </span>
              Recent transactions
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Latest 6 orders across the store
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/orders">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {recentOrders.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No orders yet"
              description="Create one from the POS to get started."
              className="m-6"
            />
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
                      <Link
                        href={`/orders/${o.id}`}
                        className="hover:text-brand-700 hover:underline"
                      >
                        {o.orderNumber}
                      </Link>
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
          <CardTitle className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Sparkles className="h-4 w-4" />
            </span>
            Quick actions
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Jump into the most common workflows
          </p>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction
            href="/pos"
            label="New Order"
            description="Take a customer order"
            icon={ShoppingCart}
            tone="brand"
          />
          <QuickAction
            href="/products"
            label="Add Product"
            description="Add a new menu item"
            icon={PackagePlus}
            tone="amber"
          />
          <QuickAction
            href="/inventory"
            label="View Inventory"
            description="Check and restock items"
            icon={Boxes}
            tone="blue"
          />
          <QuickAction
            href="/orders"
            label="View Orders"
            description="Browse all transactions"
            icon={ClipboardList}
            tone="violet"
          />
        </CardContent>
      </Card>
    </div>
  );
}

function QuickAction({
  href,
  label,
  description,
  icon: Icon,
  tone,
}: {
  href: string;
  label: string;
  description: string;
  icon: typeof ShoppingCart;
  tone: "brand" | "amber" | "blue" | "violet";
}) {
  const toneMap = {
    brand:
      "bg-gradient-to-br from-brand-500 to-brand-600 text-white shadow-brand-glow",
    amber:
      "bg-gradient-to-br from-amber-500 to-orange-400 text-white shadow-amber-glow",
    blue:
      "bg-gradient-to-br from-sky-500 to-blue-500 text-white shadow-[0_8px_20px_-8px_rgba(56,189,248,0.55)]",
    violet:
      "bg-gradient-to-br from-violet-500 to-purple-500 text-white shadow-[0_8px_20px_-8px_rgba(139,92,246,0.55)]",
  } as const;
  return (
    <Link
      href={href}
      className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-soft-lg"
    >
      <span
        className={cn(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 group-hover:rotate-[-4deg]",
          toneMap[tone],
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="flex-1">
        <p className="text-sm font-bold text-slate-900">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <ArrowRight className="h-4 w-4 text-slate-300 transition-all duration-200 group-hover:translate-x-1 group-hover:text-brand-600" />
    </Link>
  );
}
