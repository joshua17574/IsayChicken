"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CalendarDays,
  Coins,
  Info,
  Link2,
  Package,
  ShoppingCart,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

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

type SectionKey =
  | "customers"
  | "suppliers"
  | "sales"
  | "deliveries"
  | "payments"
  | "receivables";

type Metric = { label: string; value: string; hint?: string };
type Connection = {
  href: string;
  label: string;
  description: string;
};

type SectionDetail = {
  key: SectionKey;
  title: string;
  icon: LucideIcon;
  accent: Accent;
  heroValue: string;
  heroHint: string;
  summary: string;
  whatItMeans: string;
  metrics: Metric[];
  formula?: string;
  connections: Connection[];
  primary: { href: string; label: string };
};

function buildSectionDetails(data: BusinessOverviewData): Record<SectionKey, SectionDetail> {
  return {
    customers: {
      key: "customers",
      title: "Total Customers",
      icon: Users,
      accent: "teal",
      heroValue: String(data.totalCustomers),
      heroHint: "All time · across every customer type",
      summary:
        "Every person or business that buys from Isay Fried Chicken — outlet, walk-in sale, and credit customers all roll up here.",
      whatItMeans:
        "This is the master list that powers every other money metric. Each sale, payment, and receivable is attributed to a customer in this list.",
      metrics: [
        {
          label: "Lifetime revenue from customers",
          value: peso(data.totalSales),
          hint: "Total Sales linked to these customers",
        },
        {
          label: "Collected from customers",
          value: peso(data.totalPayments),
          hint: "Total Payments received",
        },
        {
          label: "Still owed by customers",
          value: peso(data.receivables),
          hint: "Outstanding Receivables",
        },
      ],
      connections: [
        {
          href: "/sales/history",
          label: "Sales History",
          description:
            "Every sale is attached to a customer. Drill into a customer to see what they bought.",
        },
        {
          href: "/payments",
          label: "Customer Payment Summary",
          description:
            "See each customer's sales, payments, and remaining balance side-by-side.",
        },
        {
          href: "/sales",
          label: "Sell Products",
          description:
            "Create a new sale for an existing customer — auto-updates their balance.",
        },
      ],
      primary: { href: "/customers", label: "Open Customers" },
    },
    suppliers: {
      key: "suppliers",
      title: "Total Suppliers",
      icon: Truck,
      accent: "lime",
      heroValue: String(data.totalSuppliers),
      heroHint: "Active partners supplying chicken & inventory",
      summary:
        "Vendors that deliver raw stock to the shop. Suppliers are the source of every Delivery you record.",
      whatItMeans:
        "Suppliers feed the inventory pipeline. Without a supplier on file, you cannot record a delivery — and without deliveries, there is no stock to sell.",
      metrics: [
        {
          label: "Lifetime spend on deliveries",
          value: peso(data.totalDeliveries),
          hint: "Total cost of goods received",
        },
        {
          label: "Deliveries this month",
          value: peso(data.thisMonth.deliveries),
          hint: "Spend MTD",
        },
        {
          label: "Deliveries today",
          value: peso(data.today.deliveries),
          hint: "Live · today",
        },
      ],
      connections: [
        {
          href: "/deliveries",
          label: "Deliveries List",
          description:
            "Every delivery references a supplier. View, filter, and add deliveries here.",
        },
        {
          href: "/purchases",
          label: "Purchases",
          description:
            "Purchase batches from suppliers that become available inventory.",
        },
        {
          href: "/inventory",
          label: "Inventory",
          description:
            "Stock supplied by these partners flows into inventory and eventually into Sales.",
        },
      ],
      primary: { href: "/suppliers", label: "Open Suppliers" },
    },
    sales: {
      key: "sales",
      title: "Total Sales",
      icon: ShoppingCart,
      accent: "emerald",
      heroValue: peso(data.totalSales),
      heroHint: "Lifetime revenue across every sale recorded",
      summary:
        "The sum of every sale line item — bodega and grocery — net of discounts, across all customers and all time.",
      whatItMeans:
        "Sales are the top of the revenue funnel. Every payment collected and every receivable outstanding traces back to a sale recorded here.",
      metrics: [
        {
          label: "Sales today",
          value: peso(data.today.sales),
          hint: "Live · today",
        },
        {
          label: "Sales this month",
          value: peso(data.thisMonth.sales),
          hint: "Month-to-date",
        },
        {
          label: "Collected so far",
          value: peso(data.totalPayments),
          hint: "Total Payments received",
        },
        {
          label: "Still unpaid",
          value: peso(data.receivables),
          hint: "Outstanding Receivables",
        },
      ],
      formula: "Total Sales − Total Payments = Outstanding Receivables",
      connections: [
        {
          href: "/sales/history",
          label: "Sales History",
          description: "Browse, filter, and inspect every recorded sale.",
        },
        {
          href: "/sales/per-item",
          label: "Per-Item Sales",
          description: "See which products and categories drive revenue.",
        },
        {
          href: "/customers",
          label: "Customers",
          description: "Sales are attributed to customers in this list.",
        },
        {
          href: "/payments",
          label: "Payments & Balances",
          description:
            "Track how much of these sales has been collected vs. still owed.",
        },
      ],
      primary: { href: "/sales", label: "Record a Sale" },
    },
    deliveries: {
      key: "deliveries",
      title: "Total Deliveries",
      icon: Package,
      accent: "sky",
      heroValue: peso(data.totalDeliveries),
      heroHint: "Lifetime spend on inventory received",
      summary:
        "The total cost of inventory received from suppliers — bags, kilos, and pieces of chicken delivered to the shop.",
      whatItMeans:
        "Deliveries are the cost side of the business. Subtract deliveries (and other expenses) from Sales to estimate gross margin.",
      metrics: [
        {
          label: "Deliveries today",
          value: peso(data.today.deliveries),
          hint: "Live · today",
        },
        {
          label: "Deliveries this month",
          value: peso(data.thisMonth.deliveries),
          hint: "Month-to-date",
        },
        {
          label: "Lifetime sales (revenue)",
          value: peso(data.totalSales),
          hint: "What this inventory ultimately sold for",
        },
      ],
      formula:
        "Total Sales − Total Deliveries = Gross trading margin (before other costs)",
      connections: [
        {
          href: "/suppliers",
          label: "Suppliers",
          description: "Each delivery is attached to a supplier on this list.",
        },
        {
          href: "/inventory",
          label: "Inventory",
          description:
            "Delivered stock lands in inventory before it becomes a Sale.",
        },
        {
          href: "/slicing/history",
          label: "Slicing History",
          description:
            "Delivered whole chicken is sliced into the cuts that the POS sells.",
        },
      ],
      primary: { href: "/deliveries", label: "Open Deliveries" },
    },
    payments: {
      key: "payments",
      title: "Total Payments",
      icon: Coins,
      accent: "slate",
      heroValue: peso(data.totalPayments),
      heroHint: "Cash collected from customers — all time",
      summary:
        "Money customers have actually paid against their balances — across cash, transfer, and other methods.",
      whatItMeans:
        "Payments turn Sales into real cash flow. The gap between Sales and Payments is exactly your Outstanding Receivables.",
      metrics: [
        {
          label: "Payments today",
          value: peso(data.today.payments),
          hint: "Live · today",
        },
        {
          label: "Payments this month",
          value: peso(data.thisMonth.payments),
          hint: "Month-to-date",
        },
        {
          label: "Lifetime sales billed",
          value: peso(data.totalSales),
          hint: "What customers were charged",
        },
        {
          label: "Still owed",
          value: peso(data.receivables),
          hint: "Outstanding Receivables",
        },
      ],
      formula: "Total Sales − Total Payments = Outstanding Receivables",
      connections: [
        {
          href: "/payments",
          label: "Payment Summary",
          description:
            "Per-customer breakdown of total sales, total paid, and remaining balance.",
        },
        {
          href: "/payments/new",
          label: "Record a Payment",
          description:
            "Log a new customer payment — instantly reduces their outstanding balance.",
        },
        {
          href: "/customers",
          label: "Customers",
          description: "Payments are linked back to specific customers.",
        },
      ],
      primary: { href: "/payments", label: "Open Payment Summary" },
    },
    receivables: {
      key: "receivables",
      title: "Outstanding Receivables",
      icon: AlertTriangle,
      accent: "amber",
      heroValue: peso(data.receivables),
      heroHint: "Money customers still owe — needs collection",
      summary:
        "Total amount that customers have been billed but not yet paid. This is uncollected revenue sitting on the books.",
      whatItMeans:
        "Receivables are the bridge between Sales (what you billed) and Payments (what you collected). High receivables means cash is tied up with customers.",
      metrics: [
        {
          label: "Lifetime sales billed",
          value: peso(data.totalSales),
          hint: "Top of the funnel",
        },
        {
          label: "Collected to date",
          value: peso(data.totalPayments),
          hint: "Total Payments received",
        },
        {
          label: "Still outstanding",
          value: peso(data.receivables),
          hint: "= Sales − Payments",
        },
      ],
      formula: "Outstanding Receivables = Total Sales − Total Payments",
      connections: [
        {
          href: "/payments",
          label: "Per-Customer Balances",
          description:
            "See exactly which customers owe what — sortable by balance.",
        },
        {
          href: "/payments/new",
          label: "Record a Payment",
          description: "Apply a new collection against a customer's balance.",
        },
        {
          href: "/customers",
          label: "Customers",
          description: "Drill into any customer's profile and history.",
        },
      ],
      primary: { href: "/payments", label: "Review Balances" },
    },
  };
}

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

function SectionDialogBody({ detail }: { detail: SectionDetail }) {
  const styles = ACCENT_STYLES[detail.accent];
  const Icon = detail.icon;
  return (
    <div className="space-y-5">
      <div
        className={cn(
          "kpi-tile relative overflow-hidden",
          styles.tile,
          styles.border,
        )}
      >
        <div className="relative z-[1] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/85">
              {detail.title}
            </p>
            <p className="font-display text-3xl font-extrabold leading-tight tracking-tight">
              {detail.heroValue}
            </p>
            <p className="text-xs font-medium text-white/85">
              {detail.heroHint}
            </p>
          </div>
          <span
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl",
              styles.icon,
            )}
          >
            <Icon className="h-6 w-6" />
          </span>
        </div>
      </div>

      <SectionBlock
        icon={<Info className="h-4 w-4 text-brand-700" />}
        title="What this section means"
      >
        <p className="text-sm leading-relaxed text-slate-700">
          {detail.summary}
        </p>
        <p className="text-sm leading-relaxed text-slate-700">
          {detail.whatItMeans}
        </p>
      </SectionBlock>

      <SectionBlock
        icon={
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-[10px] font-bold text-brand-700">
            #
          </span>
        }
        title="Key figures"
      >
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {detail.metrics.map((m) => (
            <li
              key={m.label}
              className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                {m.label}
              </p>
              <p className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                {m.value}
              </p>
              {m.hint && (
                <p className="text-xs text-muted-foreground">{m.hint}</p>
              )}
            </li>
          ))}
        </ul>
        {detail.formula && (
          <p className="mt-3 rounded-lg border border-dashed border-brand-200 bg-brand-50/70 px-3 py-2 text-xs font-semibold text-brand-800">
            {detail.formula}
          </p>
        )}
      </SectionBlock>

      <SectionBlock
        icon={<Link2 className="h-4 w-4 text-brand-700" />}
        title="Connected sections"
      >
        <ul className="space-y-2">
          {detail.connections.map((c) => (
            <li key={c.href}>
              <Link
                href={c.href}
                className="group flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-brand-800">
                    {c.label}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.description}
                  </p>
                </div>
                <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" />
              </Link>
            </li>
          ))}
        </ul>
      </SectionBlock>

      <div className="flex justify-end">
        <Link
          href={detail.primary.href}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-gradient-to-br from-brand-600 to-brand-500 px-4 text-sm font-semibold text-white shadow-brand-glow transition-all hover:brightness-105 hover:shadow-soft-lg"
        >
          {detail.primary.label}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}

function SectionBlock({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-slate-700">
        {icon}
        {title}
      </h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export function BusinessOverview({ data }: { data: BusinessOverviewData }) {
  const [active, setActive] = useState<SectionKey | null>(null);
  const details = buildSectionDetails(data);
  const activeDetail = active ? details[active] : null;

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

      <Dialog
        open={active !== null}
        onOpenChange={(open) => {
          if (!open) setActive(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {activeDetail && (
            <>
              <DialogHeader>
                <DialogTitle>{activeDetail.title}</DialogTitle>
                <DialogDescription>
                  A detailed view of this section and how it connects to the
                  rest of the business.
                </DialogDescription>
              </DialogHeader>
              <SectionDialogBody detail={activeDetail} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
