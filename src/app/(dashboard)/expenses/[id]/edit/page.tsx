import { notFound, redirect } from "next/navigation";

import { ExpenseBodegaForm } from "@/components/expenses/expense-bodega-form";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { getExpenseBodega } from "@/server/expensesBodega";

export const dynamic = "force-dynamic";

export default async function EditExpenseBodegaPage({
  params,
}: {
  params: Promise<{ id: string }>;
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
          Edit Bodega Expense
        </h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to edit bodega expenses.
        </div>
      </div>
    );
  }

  const { id } = await params;
  const expense = await getExpenseBodega(id);
  if (!expense) notFound();

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
        Edit Bodega Expense
      </h2>
      <ExpenseBodegaForm expense={expense} />
    </div>
  );
}
