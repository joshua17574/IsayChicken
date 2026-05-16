import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CircleDollarSign,
  Coins,
  Info,
  Gauge,
  Package,
  ShoppingCart,
  Truck,
  Users,
} from "lucide-react";

import { getCurrentUser } from "@/lib/auth";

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

type SummaryCardProps = {
  title: string;
  value: string;
  icon: React.ReactNode;
  bgClass: string;
};

function SummaryCard({ title, value, icon, bgClass }: SummaryCardProps) {
  return (
    <div className="h-full">
      <div
        className={`flex h-full items-center justify-between rounded-lg border-0 p-3 text-white shadow-sm ${bgClass}`}
      >
        <div>
          <h6 className="mb-1 text-sm font-semibold">{title}</h6>
          <h4 className="text-2xl font-bold">{value}</h4>
        </div>
        <div className="opacity-90">{icon}</div>
      </div>
    </div>
  );
}

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const firstName = user?.name?.split(" ")[0] ?? "Cristy";
  const data = SUMMARY_DATA;

  return (
    <div className="p-3">
      {/* Welcome Message */}
      <div className="mb-3">
        <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-slate-500 shadow-sm">
          <Info className="mt-0.5 h-5 w-5 text-blue-600" />
          <p className="m-0">
            Welcome back, <strong>{firstName}</strong>! Here&rsquo;s your
            business summary for today.
          </p>
        </div>
      </div>

      {/* Page Title */}
      <div className="mb-2">
        <h4 className="m-0 flex items-center gap-2 text-2xl font-bold text-slate-900">
          <Gauge className="h-6 w-6" /> Dashboard Overview
        </h4>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          title="Total Customers"
          value={String(data.totalCustomers)}
          icon={<Users className="h-12 w-12" />}
          bgClass="bg-blue-600"
        />
        <SummaryCard
          title="Total Suppliers"
          value={String(data.totalSuppliers)}
          icon={<Truck className="h-12 w-12" />}
          bgClass="bg-slate-500"
        />
        <SummaryCard
          title="Total Sales"
          value={peso(data.totalSales)}
          icon={<ShoppingCart className="h-12 w-12" />}
          bgClass="bg-emerald-600"
        />
        <SummaryCard
          title="Total Deliveries"
          value={peso(data.totalDeliveries)}
          icon={<Package className="h-12 w-12" />}
          bgClass="bg-cyan-600"
        />
        <SummaryCard
          title="Total Payments"
          value={peso(data.totalPayments)}
          icon={<Coins className="h-12 w-12" />}
          bgClass="bg-slate-900"
        />
        <SummaryCard
          title="Outstanding Receivables"
          value={peso(data.receivables)}
          icon={<AlertTriangle className="h-12 w-12" />}
          bgClass="bg-red-600"
        />
      </div>

      {/* Today & Monthly */}
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Today */}
        <div className="rounded-lg border-0 bg-slate-900 p-3 text-white shadow-sm">
          <h6 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <Calendar className="h-5 w-5" /> Today
          </h6>
          <p className="mb-1">
            Sales: <strong>{peso(data.today.sales)}</strong>
          </p>
          <p className="mb-1">
            Deliveries: <strong>{peso(data.today.deliveries)}</strong>
          </p>
          <p className="m-0">
            Payments: <strong>{peso(data.today.payments)}</strong>
          </p>
        </div>

        {/* This Month */}
        <div className="rounded-lg border-0 bg-cyan-600 p-3 text-white shadow-sm">
          <h6 className="mb-3 flex items-center gap-2 text-base font-semibold">
            <CalendarDays className="h-5 w-5" /> This Month
          </h6>
          <p className="mb-1">
            Sales: <strong>{peso(data.thisMonth.sales)}</strong>
          </p>
          <p className="mb-1">
            Deliveries: <strong>{peso(data.thisMonth.deliveries)}</strong>
          </p>
          <p className="m-0">
            Payments: <strong>{peso(data.thisMonth.payments)}</strong>
          </p>
        </div>
      </div>

      {/* Decorative unused icon to keep imports tidy when refactoring */}
      <span className="sr-only">
        <CircleDollarSign className="hidden" />
      </span>
    </div>
  );
}
