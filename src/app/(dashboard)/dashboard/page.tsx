import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  Coins,
  Gauge,
  Package,
  ShoppingCart,
  Sparkles,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { getCurrentUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

const SUMMARY_DATA = {
  totalCustomers: 108,
  totalSuppliers: 7,
  totalSales: 81_589_282.38,
  totalDeliveries: 64_644_562.65,
  totalPayments: 54_606_766.0,
  receivables: 26_982_516.38,
  today: {
    sales: 45_860.5,
    deliveries: 12_012.5,
    payments: 74_020.0,
  },
  thisMonth: {
    sales: 3_100_124.45,
    deliveries: 2_345_297.5,
    payments: 1_766_721.0,
  },
};

const PHP_FORMATTER = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
});

function peso(value: number): string {
  return PHP_FORMATTER.format(value);
}

type Accent =
  | "emerald"
  | "teal"
  | "lime"
  | "sky"
  | "slate"
  | "amber"
  | "rose";

const ACCENT_STYLES: Record<
  Accent,
  { tile: string; border: string; icon: string; chip: string }
> = {
  emerald: {
    tile: "bg-gradient-to-br from-emerald-600 to-emerald-500 text-white",
    border: "border-emerald-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  teal: {
    tile: "bg-gradient-to-br from-teal-600 to-teal-500 text-white",
    border: "border-teal-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  lime: {
    tile: "bg-gradient-to-br from-lime-600 to-lime-500 text-white",
    border: "border-lime-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  sky: {
    tile: "bg-gradient-to-br from-sky-600 to-sky-500 text-white",
    border: "border-sky-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  slate: {
    tile: "bg-gradient-to-br from-slate-900 to-slate-700 text-white",
    border: "border-slate-700/60",
    icon: "bg-white/10 text-white ring-1 ring-white/15",
    chip: "bg-white/15 text-white",
  },
  amber: {
    tile: "bg-gradient-to-br from-amber-500 to-orange-500 text-white",
    border: "border-amber-300/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
  rose: {
    tile: "bg-gradient-to-br from-rose-600 to-rose-500 text-white",
    border: "border-rose-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
    chip: "bg-white/20 text-white",
  },
};

type SummaryCardProps = {
  title: string;
  value: string;
  icon: LucideIcon;
  accent: Accent;
  hint?: string;
};

function SummaryCard({ title, value, icon: Icon, accent, hint }: SummaryCardProps) {
  const styles = ACCENT_STYLES[accent];
  return (
    <div
      className={cn(
        "kpi-tile group h-full transition-all duration-300 hover:-translate-y-1 hover:shadow-emerald-glow-lg",
        styles.tile,
        styles.border,
      )}
    >
      <div className="relative z-[1] flex h-full items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/85">
            {title}
          </p>
          <p className="font-display text-[26px] font-extrabold leading-tight tracking-tight">
            {value}
          </p>
          {hint && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                styles.chip,
              )}
            >
              {hint}
            </span>
          )}
        </div>
        <span
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
            styles.icon,
          )}
        >
          <Icon className="h-6 w-6" />
        </span>
      </div>
    </div>
  );
}

function MetricLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/10 py-2 last:border-b-0">
      <span className="text-sm text-white/80">{label}</span>
      <span className="font-display text-lg font-extrabold tracking-tight">
        {value}
      </span>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const firstName = user?.name?.split(" ")[0] ?? "Chef";
  const data = SUMMARY_DATA;

  return (
    <div className="space-y-6">
      {/* Welcome / Page header */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-soft">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-brand-radial opacity-90"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-emerald-300/30 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-4">
            <span className="brand-gradient-vivid flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-emerald-glow ring-1 ring-white/40">
              <Gauge className="h-7 w-7" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.18em] text-brand-700">
                <Sparkles className="h-3 w-3" /> Dashboard
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Welcome back, {firstName}
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Here&rsquo;s a snapshot of how the shop is performing today and
                this month — fresh and crispy.
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-2 self-start rounded-full border border-emerald-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-brand-700 shadow-sm backdrop-blur sm:inline-flex">
            <span className="pulse-dot" />
            Live data feed
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <section aria-label="Business summary">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
            Business overview
          </h2>
          <p className="text-xs font-medium text-muted-foreground">
            Updated just now
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
          <SummaryCard
            title="Total Customers"
            value={String(data.totalCustomers)}
            icon={Users}
            accent="teal"
            hint="All time"
          />
          <SummaryCard
            title="Total Suppliers"
            value={String(data.totalSuppliers)}
            icon={Truck}
            accent="lime"
            hint="Active partners"
          />
          <SummaryCard
            title="Total Sales"
            value={peso(data.totalSales)}
            icon={ShoppingCart}
            accent="emerald"
            hint="Lifetime revenue"
          />
          <SummaryCard
            title="Total Deliveries"
            value={peso(data.totalDeliveries)}
            icon={Package}
            accent="sky"
            hint="Lifetime"
          />
          <SummaryCard
            title="Total Payments"
            value={peso(data.totalPayments)}
            icon={Coins}
            accent="slate"
            hint="Collected"
          />
          <SummaryCard
            title="Outstanding Receivables"
            value={peso(data.receivables)}
            icon={AlertTriangle}
            accent="amber"
            hint="Needs attention"
          />
        </div>
      </section>

      {/* Today & Monthly panels */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="kpi-tile bg-gradient-to-br from-emerald-900 via-emerald-700 to-emerald-600 text-white">
          <div className="relative z-[1]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                  <Calendar className="h-4 w-4" />
                </span>
                Today
              </h3>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                Live
              </span>
            </div>
            <MetricLine label="Sales" value={peso(data.today.sales)} />
            <MetricLine label="Deliveries" value={peso(data.today.deliveries)} />
            <MetricLine label="Payments" value={peso(data.today.payments)} />
          </div>
        </div>
        <div className="kpi-tile bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 text-white">
          <div className="relative z-[1]">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-bold">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                  <CalendarDays className="h-4 w-4" />
                </span>
                This Month
              </h3>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider">
                MTD
              </span>
            </div>
            <MetricLine label="Sales" value={peso(data.thisMonth.sales)} />
            <MetricLine
              label="Deliveries"
              value={peso(data.thisMonth.deliveries)}
            />
            <MetricLine label="Payments" value={peso(data.thisMonth.payments)} />
          </div>
        </div>
      </section>

      {/* Sr-only header reference for SEO */}
      <span className="sr-only">
        <PageHeader title="Dashboard" />
      </span>
    </div>
  );
}
