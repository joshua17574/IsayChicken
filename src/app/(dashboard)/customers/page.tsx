import { Plus } from "lucide-react";
import { redirect } from "next/navigation";

import { CustomerFilters } from "@/components/customers/customer-filters";
import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerPagination } from "@/components/customers/customer-pagination";
import { CustomersTable } from "@/components/customers/customers-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomerNames, listCustomersPaged } from "@/server/customers";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { name?: string; page?: string; limit?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="p-3">
        <h2 className="mb-3 text-2xl font-bold text-slate-900">Customers</h2>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          Configure MongoDB to manage customers.
        </div>
      </div>
    );
  }

  const name = (searchParams.name ?? "").trim();
  const page = Number(searchParams.page) || 1;
  const limit = Number(searchParams.limit) || 100;

  const [{ items, page: currentPage, totalPages, limit: currentLimit }, names] =
    await Promise.all([
      listCustomersPaged({ name, page, limit }),
      listCustomerNames(),
    ]);

  return (
    <div className="p-3">
      <h2 className="mb-3 text-2xl font-bold text-slate-900">Customers</h2>

      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <CustomerFilters
          names={names}
          currentName={name}
          currentLimit={currentLimit}
        />
        <CustomerForm
          trigger={
            <button
              type="button"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" /> Add Customer
            </button>
          }
        />
      </div>

      <CustomersTable customers={items} />
      <CustomerPagination page={currentPage} totalPages={totalPages} />
    </div>
  );
}
