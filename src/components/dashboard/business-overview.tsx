"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarDays,
  Coins,
  Package,
  ShoppingCart,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const BusinessOverviewDetailDialog = dynamic(
  () =>
    import("@/components/dashboard/business-overview-detail-dialog").then(
      (mod) => mod.BusinessOverviewDetailDialog,
    ),
  { ssr: false },
);

export type BusinessOverviewData = {
  totalCustomers: number;
  totalSuppliers: number;
  totalSales: number;
  totalDeliveries: number;
  totalPayments: number;
  receivables: number;
  today: {
    sales: number;
    deliveries: number;
    payments: number;
  };
  thisMonth: {
    sales: number;
    deliveries: number;
    payments: number;
  };
};

export type SectionKey =
  | "customers"
  | "suppliers"
  | "sales"
  | "deliveries"
  | "payments"
  | "receivables";

type Accent = "emerald" | "teal" | "lime" | "sky" | "slate" | "amber";

const PHP_FORMATTER = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
});

function peso(value: number): string {
  return PHP_FORMATTER.format(value);
}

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
};

type SummaryCardProps = {
  title: string;
  value: string;
  icon: LucideIcon;
  accent: Accent;
  hint?: string;
  onSelect: () => void;
};

function SummaryCard({
  title,
  value,
  icon: Icon,
  accent,
  hint,
  onSelect,
}: SummaryCardProps) {
  const styles = ACCENT_STYLES[accent];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Open summary for ${title}`}
      className={cn(
        "kpi-tile group h-full w-full cursor-pointer text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-emerald-glow-lg focus:outline-none focus-visible:-translate-y-1 focus-visible:shadow-emerald-glow-lg focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-700",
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
      <span className="pointer-events-none absolute bottom-2 right-3 z-[1] inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
        Details <ArrowRight className="h-3 w-3" />
      </span>
    </button>
  );
}

function MetricLineButton({
  label,
  value,
  onSelect,
}: {
  label: string;
  value: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Open details for ${label}`}
      className="group flex w-full items-baseline justify-between gap-3 border-b border-white/10 py-2 text-left transition-colors hover:bg-white/5 focus:outline-none focus-visible:bg-white/10 last:border-b-0"
    >
      <span className="inline-flex items-center gap-1.5 text-sm text-white/80 group-hover:text-white">
        {label}
        <ArrowRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="font-display text-lg font-extrabold tracking-tight">
        {value}
      </span>
    </button>
  );
}

export function BusinessOverview({ data }: { data: BusinessOverviewData }) {
  const [active, setActive] = useState<SectionKey | null>(null);

  return (
    <>
      <section aria-label="Business summary">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
            Business overview
          </h2>
          <p className="text-xs font-medium text-muted-foreground">
            Tap any card for a detailed summary
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
          <SummaryCard
            title="Total Customers"
            value={String(data.totalCustomers)}
            icon={Users}
            accent="teal"
            hint="All time"
            onSelect={() => setActive("customers")}
          />
          <SummaryCard
            title="Total Suppliers"
            value={String(data.totalSuppliers)}
            icon={Truck}
            accent="lime"
            hint="Active partners"
            onSelect={() => setActive("suppliers")}
          />
          <SummaryCard
            title="Total Sales"
            value={peso(data.totalSales)}
            icon={ShoppingCart}
            accent="emerald"
            hint="Lifetime revenue"
            onSelect={() => setActive("sales")}
          />
          <SummaryCard
            title="Total Deliveries"
            value={peso(data.totalDeliveries)}
            icon={Package}
            accent="sky"
            hint="Lifetime"
            onSelect={() => setActive("deliveries")}
          />
          <SummaryCard
            title="Total Payments"
            value={peso(data.totalPayments)}
            icon={Coins}
            accent="slate"
            hint="Collected"
            onSelect={() => setActive("payments")}
          />
          <SummaryCard
            title="Outstanding Receivables"
            value={peso(data.receivables)}
            icon={AlertTriangle}
            accent="amber"
            hint="Needs attention"
            onSelect={() => setActive("receivables")}
          />
        </div>
      </section>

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
            <MetricLineButton
              label="Sales"
              value={peso(data.today.sales)}
              onSelect={() => setActive("sales")}
            />
            <MetricLineButton
              label="Deliveries"
              value={peso(data.today.deliveries)}
              onSelect={() => setActive("deliveries")}
            />
            <MetricLineButton
              label="Payments"
              value={peso(data.today.payments)}
              onSelect={() => setActive("payments")}
            />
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
            <MetricLineButton
              label="Sales"
              value={peso(data.thisMonth.sales)}
              onSelect={() => setActive("sales")}
            />
            <MetricLineButton
              label="Deliveries"
              value={peso(data.thisMonth.deliveries)}
              onSelect={() => setActive("deliveries")}
            />
            <MetricLineButton
              label="Payments"
              value={peso(data.thisMonth.payments)}
              onSelect={() => setActive("payments")}
            />
          </div>
        </div>
      </section>

      {active && (
        <BusinessOverviewDetailDialog
          active={active}
          data={data}
          onClose={() => setActive(null)}
        />
      )}
    </>
  );
}
