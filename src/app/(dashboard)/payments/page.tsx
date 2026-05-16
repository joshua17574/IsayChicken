import { redirect } from "next/navigation";

import { PaymentSummaryFilters } from "@/components/payments/payment-summary-filters";
import { PaymentSummaryTable } from "@/components/payments/payment-summary-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomerPaymentSummary } from "@/server/customerPayments";
import type { CustomerPaymentSummaryType } from "@/types";

export const dynamic = "force-dynamic";

const VALID_TYPES: CustomerPaymentSummaryType[] = [
  "All",
  "Outlet",
  "Sale",
  "Credit",
];

function parseType(value?: string): CustomerPaymentSummaryType {
  if (!value) return "All";
  return (VALID_TYPES as string[]).includes(value)
    ? (value as CustomerPaymentSummaryType)
    : "All";
}

export default async function PaymentsHistoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Payment History
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to browse customer payment history.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const type = parseType(params.type);
  const search = (params.search ?? "").trim();

  const rows = await listCustomerPaymentSummary({ type, search });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
          Customer Payment Summary
        </h2>
      </div>

      <PaymentSummaryFilters type={type} search={search} />

      <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 no-print">
          <strong className="text-sm font-semibold text-slate-900">
            Customer Payment Summary
          </strong>
          <div className="text-xs text-slate-500">
            {rows.length} {rows.length === 1 ? "customer" : "customers"}
          </div>
        </div>
        <div className="p-4">
          <PaymentSummaryTable rows={rows} />
        </div>
      </div>
    </div>
  );
}
