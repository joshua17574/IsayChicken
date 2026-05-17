import { PlusCircle } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { RecordPaymentForm } from "@/components/payments/record-payment-form";
import { Card, CardContent } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";

export const dynamic = "force-dynamic";

export default async function RecordPaymentPage() {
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
          title="Record Payment"
          icon={<PlusCircle className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to record customer payments.
        </div>
      </div>
    );
  }

  const customers = await listCustomers();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Revenue"
        title="Record Payment"
        description="Record a new customer payment transaction."
        icon={<PlusCircle className="h-6 w-6" />}
      />

      <Card>
        <CardContent className="p-6">
          <RecordPaymentForm customers={customers} />
        </CardContent>
      </Card>
    </div>
  );
}
