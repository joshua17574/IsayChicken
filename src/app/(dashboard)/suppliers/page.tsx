import { Plus, UserCheck } from "lucide-react";
import { redirect } from "next/navigation";

import { SupplierFilters } from "@/components/suppliers/supplier-filters";
import { SupplierForm } from "@/components/suppliers/supplier-form";
import { SupplierPagination } from "@/components/suppliers/supplier-pagination";
import { SuppliersTable } from "@/components/suppliers/suppliers-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccess, getCurrentUser } from "@/lib/auth";
import { isDbConfigured } from "@/lib/mongodb";
import { listSupplierNames, listSuppliersPaged } from "@/server/suppliers";

export const dynamic = "force-dynamic";

export default async function SuppliersPage({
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
          title="Suppliers"
          icon={<UserCheck className="h-6 w-6" />}
        />
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 shadow-soft">
          Configure MongoDB to manage suppliers.
        </div>
      </div>
    );
  }

  const params = await searchParams;
  const name = (params.name ?? "").trim();
  const page = Number(params.page) || 1;
  const limit = Number(params.limit) || 10;

  const [{ items, page: currentPage, totalPages, limit: currentLimit }, names] =
    await Promise.all([
      listSuppliersPaged({ name, page, limit }),
      listSupplierNames(),
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Suppliers"
        description="Track and manage your supplier partnerships."
        icon={<UserCheck className="h-6 w-6" />}
        actions={
          <SupplierForm
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> Add Supplier
              </Button>
            }
          />
        }
      />

      <SupplierFilters
        names={names}
        currentName={name}
        currentLimit={currentLimit}
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 border-b py-4">
          <CardTitle className="text-sm">All Supplier Info</CardTitle>
          <span className="text-xs text-muted-foreground">
            {items.length} {items.length === 1 ? "supplier" : "suppliers"}
          </span>
        </CardHeader>
        <CardContent className="p-4">
          <SuppliersTable suppliers={items} />
          <SupplierPagination page={currentPage} totalPages={totalPages} />
        </CardContent>
      </Card>
    </div>
  );
}
