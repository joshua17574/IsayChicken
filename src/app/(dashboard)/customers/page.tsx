import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerSearch } from "@/components/customers/customer-search";
import { CustomersTable } from "@/components/customers/customers-table";
import { PaginationControls } from "@/components/ui/pagination-controls";
import { isDbConfigured } from "@/lib/mongodb";
import { listCustomers } from "@/server/customers";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { q?: string; page?: string; pageSize?: string };
}) {
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage customers.
      </div>
    );
  }
  const query = (searchParams.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(searchParams.page ?? "1", 10) || 1);
  const pageSize = Math.min(
    200,
    Math.max(10, Number.parseInt(searchParams.pageSize ?? "50", 10) || 50),
  );
  const list = await listCustomers(query, { page, pageSize });
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Management"
        title="Customers"
        description={`Manage your loyal customers and delivery contacts. ${list.total.toLocaleString()} customers.`}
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
          <CustomersTable customers={list.customers} query={query} />
          <PaginationControls
            page={list.page}
            totalPages={list.totalPages}
            total={list.total}
            pageSize={list.pageSize}
          />
        </CardContent>
      </Card>
    </div>
  );
}
