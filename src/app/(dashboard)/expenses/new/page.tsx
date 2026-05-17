import { PlusCircle } from "lucide-react";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/layout/page-header";
import { ExpenseBodegaForm } from "@/components/expenses/expense-bodega-form";
import { Card, CardContent } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export default async function AddExpenseBodegaPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Stock"
          title="Add Bodega Expense"
          icon={<PlusCircle className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to record bodega expenses.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Stock"
        title="Add Bodega Expense"
        description="Record a new bodega expense entry."
        icon={<PlusCircle className="h-6 w-6" />}
      />

      <Card>
        <CardContent className="p-6">
          <ExpenseBodegaForm />
        </CardContent>
      </Card>
    </div>
  );
}
