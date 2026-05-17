import { Plus, Users } from "lucide-react";
import { redirect } from "next/navigation";

import { CustomerFilters } from "@/components/customers/customer-filters";
import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerPagination } from "@/components/customers/customer-pagination";
import { CustomersTable } from "@/components/customers/customers-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomerNames, listCustomersPaged } from "@/server/customers";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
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
          eyebrow="People"
          title="Customers"
          icon={<Users className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage customers.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const name = (params.name ?? "").trim();
  const page = Number(params.page) || 1;
  const limit = Number(params.limit) || 100;

  const [{ items, page: currentPage, totalPages, limit: currentLimit }, names] =
    await Promise.all([
      listCustomersPaged({ name, page, limit }),
      listCustomerNames(),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Customers"
        description="View and manage your customer directory."
        icon={<Users className="h-6 w-6" />}
        actions={
          <CustomerForm
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> Add Customer
              </Button>
            }
          />
        }
      />

      <CustomerFilters
        names={names}
        currentName={name}
        currentLimit={currentLimit}
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">All Customer Info</CardTitle>
          <span className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? "customer" : "customers"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <CustomersTable customers={items} />
          <CustomerPagination page={currentPage} totalPages={totalPages} />
        </CardContent>
      </Card>
    </div>
  );
}
