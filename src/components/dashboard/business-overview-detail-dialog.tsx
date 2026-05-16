"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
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
import type {
  BusinessOverviewData,
  SectionKey,
} from "@/components/dashboard/business-overview";

type Accent = "emerald" | "teal" | "lime" | "sky" | "slate" | "amber";
type Metric = { label: string; value: string; hint?: string };
type Connection = {
  href: string;
  label: string;
  description: string;
};
type SectionDetail = {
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
  { tile: string; border: string; icon: string }
> = {
  emerald: {
    tile: "bg-gradient-to-br from-emerald-600 to-emerald-500 text-white",
    border: "border-emerald-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
  },
  teal: {
    tile: "bg-gradient-to-br from-teal-600 to-teal-500 text-white",
    border: "border-teal-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
  },
  lime: {
    tile: "bg-gradient-to-br from-lime-600 to-lime-500 text-white",
    border: "border-lime-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
  },
  sky: {
    tile: "bg-gradient-to-br from-sky-600 to-sky-500 text-white",
    border: "border-sky-400/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
  },
  slate: {
    tile: "bg-gradient-to-br from-slate-900 to-slate-700 text-white",
    border: "border-slate-700/60",
    icon: "bg-white/10 text-white ring-1 ring-white/15",
  },
  amber: {
    tile: "bg-gradient-to-br from-amber-500 to-orange-500 text-white",
    border: "border-amber-300/60",
    icon: "bg-white/15 text-white ring-1 ring-white/30",
  },
};

function buildSectionDetails(
  data: BusinessOverviewData,
): Record<SectionKey, SectionDetail> {
  return {
    customers: {
      title: "Total Customers",
      icon: Users,
      accent: "teal",
      heroValue: String(data.totalCustomers),
      heroHint: "All time, across every customer type",
      summary:
        "Every person or business that buys from Isay Fried Chicken is counted here.",
      whatItMeans:
        "Customers connect sales, payments, and outstanding balances across the shop.",
      metrics: [
        { label: "Lifetime revenue", value: peso(data.totalSales) },
        { label: "Collected", value: peso(data.totalPayments) },
        { label: "Still owed", value: peso(data.receivables) },
      ],
      connections: [
        {
          href: "/sales/history",
          label: "Sales History",
          description: "Review what each customer bought.",
        },
        {
          href: "/payments",
          label: "Payment Summary",
          description: "Compare sales, payments, and balances by customer.",
        },
        {
          href: "/sales",
          label: "Sell Products",
          description: "Record a new sale for an existing customer.",
        },
      ],
      primary: { href: "/customers", label: "Open Customers" },
    },
    suppliers: {
      title: "Total Suppliers",
      icon: Truck,
      accent: "lime",
      heroValue: String(data.totalSuppliers),
      heroHint: "Active partners supplying inventory",
      summary: "Vendors that deliver raw stock to the shop are counted here.",
      whatItMeans:
        "Suppliers feed the inventory pipeline and connect deliveries to stock movement.",
      metrics: [
        { label: "Lifetime deliveries", value: peso(data.totalDeliveries) },
        { label: "This month", value: peso(data.thisMonth.deliveries) },
        { label: "Today", value: peso(data.today.deliveries) },
      ],
      connections: [
        {
          href: "/deliveries",
          label: "Deliveries List",
          description: "View and add supplier deliveries.",
        },
        {
          href: "/purchases",
          label: "Purchases",
          description: "Track purchase batches that become inventory.",
        },
        {
          href: "/inventory",
          label: "Inventory",
          description: "Follow delivered stock into saleable inventory.",
        },
      ],
      primary: { href: "/suppliers", label: "Open Suppliers" },
    },
    sales: {
      title: "Total Sales",
      icon: ShoppingCart,
      accent: "emerald",
      heroValue: peso(data.totalSales),
      heroHint: "Lifetime revenue across every sale",
      summary:
        "The sum of every recorded sale line, net of discounts, across customers.",
      whatItMeans:
        "Sales are the revenue base for payment collection and receivables.",
      metrics: [
        { label: "Today", value: peso(data.today.sales) },
        { label: "This month", value: peso(data.thisMonth.sales) },
        { label: "Collected", value: peso(data.totalPayments) },
        { label: "Unpaid", value: peso(data.receivables) },
      ],
      formula: "Total Sales - Total Payments = Outstanding Receivables",
      connections: [
        {
          href: "/sales/history",
          label: "Sales History",
          description: "Browse, filter, and inspect every sale.",
        },
        {
          href: "/sales/per-item",
          label: "Per-Item Sales",
          description: "See which products and categories drive revenue.",
        },
        {
          href: "/payments",
          label: "Payments & Balances",
          description: "Track collected cash versus outstanding balances.",
        },
      ],
      primary: { href: "/sales", label: "Record a Sale" },
    },
    deliveries: {
      title: "Total Deliveries",
      icon: Package,
      accent: "sky",
      heroValue: peso(data.totalDeliveries),
      heroHint: "Lifetime spend on inventory received",
      summary: "The total cost of inventory received from suppliers.",
      whatItMeans:
        "Deliveries are the cost side of the business and feed stock movement.",
      metrics: [
        { label: "Today", value: peso(data.today.deliveries) },
        { label: "This month", value: peso(data.thisMonth.deliveries) },
        { label: "Lifetime sales", value: peso(data.totalSales) },
      ],
      formula: "Total Sales - Total Deliveries = Gross trading margin",
      connections: [
        {
          href: "/suppliers",
          label: "Suppliers",
          description: "Each delivery belongs to a supplier.",
        },
        {
          href: "/inventory",
          label: "Inventory",
          description: "Delivered stock lands in inventory.",
        },
        {
          href: "/slicing/history",
          label: "Slicing History",
          description: "Track whole chicken sliced into saleable cuts.",
        },
      ],
      primary: { href: "/deliveries", label: "Open Deliveries" },
    },
    payments: {
      title: "Total Payments",
      icon: Coins,
      accent: "slate",
      heroValue: peso(data.totalPayments),
      heroHint: "Cash collected from customers",
      summary:
        "Money customers have actually paid against their balances is counted here.",
      whatItMeans:
        "Payments turn billed sales into cash flow and reduce receivables.",
      metrics: [
        { label: "Today", value: peso(data.today.payments) },
        { label: "This month", value: peso(data.thisMonth.payments) },
        { label: "Sales billed", value: peso(data.totalSales) },
        { label: "Still owed", value: peso(data.receivables) },
      ],
      formula: "Total Sales - Total Payments = Outstanding Receivables",
      connections: [
        {
          href: "/payments",
          label: "Payment Summary",
          description: "See customer sales, paid amount, and balance.",
        },
        {
          href: "/payments/new",
          label: "Record a Payment",
          description: "Apply a collection against a customer balance.",
        },
        {
          href: "/customers",
          label: "Customers",
          description: "Payments link back to customer accounts.",
        },
      ],
      primary: { href: "/payments", label: "Open Payment Summary" },
    },
    receivables: {
      title: "Outstanding Receivables",
      icon: AlertTriangle,
      accent: "amber",
      heroValue: peso(data.receivables),
      heroHint: "Money customers still owe",
      summary: "Billed sales that have not yet been paid.",
      whatItMeans:
        "Receivables show where cash is still tied up with customers.",
      metrics: [
        { label: "Sales billed", value: peso(data.totalSales) },
        { label: "Collected", value: peso(data.totalPayments) },
        { label: "Outstanding", value: peso(data.receivables) },
      ],
      formula: "Outstanding Receivables = Total Sales - Total Payments",
      connections: [
        {
          href: "/payments",
          label: "Per-Customer Balances",
          description: "See which customers owe what.",
        },
        {
          href: "/payments/new",
          label: "Record a Payment",
          description: "Reduce a customer's outstanding balance.",
        },
        {
          href: "/customers",
          label: "Customers",
          description: "Drill into customer history.",
        },
      ],
      primary: { href: "/payments", label: "Review Balances" },
    },
  };
}

function SectionDialogBody({ detail }: { detail: SectionDetail }) {
  const styles = ACCENT_STYLES[detail.accent];
  const Icon = detail.icon;
  return (
    <div className="space-y-5">
      <div className={cn("kpi-tile relative overflow-hidden", styles.tile, styles.border)}>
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
          <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl", styles.icon)}>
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

export function BusinessOverviewDetailDialog({
  active,
  data,
  onClose,
}: {
  active: SectionKey;
  data: BusinessOverviewData;
  onClose: () => void;
}) {
  const detail = buildSectionDetails(data)[active];

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{detail.title}</DialogTitle>
          <DialogDescription>
            A detailed view of this section and how it connects to the rest of
            the business.
          </DialogDescription>
        </DialogHeader>
        <SectionDialogBody detail={detail} />
      </DialogContent>
    </Dialog>
  );
}
