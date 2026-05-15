import { Plus, Users } from "lucide-react";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerSearch } from "@/components/customers/customer-search";
import { CustomersTable } from "@/components/customers/customers-table";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!canAccess(user.role, ["admin", "manager", "cashier"])) {
    redirect("/dashboard");
  }
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage customers.
      </div>
    );
  }
  const query = (searchParams.q ?? "").trim();
  const customers = await listCustomers(query);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Customers"
        description="Manage your loyal customers and delivery contacts."
        icon={<Users className="h-6 w-6" />}
        actions={
          <CustomerForm
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> Add customer
              </Button>
            }
          />
        }
      />
      <CustomerSearch />
      <Card>
        <CardContent className="p-0">
          <CustomersTable customers={customers} query={query} />
        </CardContent>
      </Card>
    </div>
  );
}
