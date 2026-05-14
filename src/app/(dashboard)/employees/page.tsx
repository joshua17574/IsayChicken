import { redirect } from "next/navigation";
import { Pencil, Plus, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import type { Role } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UserForm } from "@/components/employees/user-form";
import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { isDbConfigured } from "@/lib/mongodb";
import { formatShortDate } from "@/lib/utils";
import { listUsers } from "@/server/users";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  if (me.role !== "admin") redirect("/dashboard");
  if (!(await isDbConfigured())) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Configure MongoDB to manage employees.
      </div>
    );
  }
  const users = await listUsers();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Employees"
        description="Manage user accounts and roles for the POS system."
        actions={
          <UserForm
            trigger={
              <Button>
                <Plus className="h-4 w-4" /> Add user
              </Button>
            }
          />
        }
      />
      <Card>
        <CardContent className="p-0">
          {users.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No users yet"
              description="Add a user to get started."
              className="m-6"
            />
          ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.name}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell>
                    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold", ROLE_STYLES[u.role])}>
                      {ROLE_LABELS[u.role]}
                    </span>
                  </TableCell>
                  <TableCell>
                    {u.active ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="muted">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatShortDate(u.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <UserForm
                        user={u}
                        trigger={
                          <Button variant="ghost" size="sm">
                            <Pencil className="h-4 w-4" />
                          </Button>
                        }
                      />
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

const ROLE_STYLES: Record<Role, string> = {
  admin: "border-amber-200 bg-amber-50 text-amber-800",
  manager: "border-sky-200 bg-sky-50 text-sky-800",
  cashier: "border-brand-200 bg-brand-50 text-brand-800",
  kitchen: "border-orange-200 bg-orange-50 text-orange-800",
};
