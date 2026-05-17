import { ClipboardList } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { PaymentSummaryFilters } from "@/components/payments/payment-summary-filters";
import { PaymentSummaryTable } from "@/components/payments/payment-summary-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
      <div className="space-y-6">
        <PageHeader
          eyebrow="Revenue"
          title="Payment History"
          icon={<ClipboardList className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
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
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Customer Payment Summary"
        description="Overview of customer payment balances and history."
        icon={<ClipboardList className="h-6 w-6" />}
      />

      <PaymentSummaryFilters type={type} search={search} />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">Customer Payment Summary</CardTitle>
          <span className="text-xs text-muted-foreground">
            {rows.length} {rows.length === 1 ? "customer" : "customers"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <PaymentSummaryTable rows={rows} />
        </CardContent>
      </Card>
    </div>
  );
}
