import { Pencil, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CustomerForm } from "@/components/customers/customer-form";
import { CustomerSearch } from "@/components/customers/customer-search";
import { DeleteCustomerButton } from "@/components/customers/delete-customer-button";
import { isDbConfigured } from "@/lib/mongodb";
import { formatCurrency, formatShortDate } from "@/lib/utils";
import { listCustomers } from "@/server/customers";

export const dynamic = "force-dynamic";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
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
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-800">
            Customers
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage your loyal customers and delivery contacts.
          </p>
        </div>
        <CustomerForm
          trigger={
            <Button>
              <Plus className="h-4 w-4" /> Add customer
            </Button>
          }
        />
      </div>
      <CustomerSearch />
      <Card>
        <CardContent className="p-0">
          {customers.length === 0 ? (
            <div className="p-12 text-center text-sm text-muted-foreground">
              {query
                ? `No customers match "${query}".`
                : "No customers yet. Add one to get started."}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Total spent</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell>{c.phone || "—"}</TableCell>
                    <TableCell className="max-w-[280px] truncate text-xs text-muted-foreground">
                      {c.address || "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {c.totalOrders}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {formatCurrency(c.totalSpent)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatShortDate(c.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <CustomerForm
                          customer={c}
                          trigger={
                            <Button variant="ghost" size="sm">
                              <Pencil className="h-4 w-4" />
                            </Button>
                          }
                        />
                        <DeleteCustomerButton id={c.id} name={c.name} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
