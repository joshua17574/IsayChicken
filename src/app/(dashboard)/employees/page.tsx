import { redirect } from "next/navigation";
import {
  ChefHat,
  Crown,
  Pencil,
  Plus,
  ShieldCheck,
  ShoppingCart,
  UserCheck,
  UserCog,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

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
  const totals = {
    all: users.length,
    active: users.filter((u) => u.active).length,
    admins: users.filter((u) => u.role === "admin").length,
    cashiers: users.filter((u) => u.role === "cashier").length,
    kitchen: users.filter((u) => u.role === "kitchen").length,
  };
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System"
        title="Employees"
        description="Manage user accounts and roles for the POS system."
        icon={<UserCog className="h-6 w-6" />}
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <EmployeeStat
          icon={UserCheck}
          label="Active"
          value={`${totals.active}/${totals.all}`}
          tone="bg-brand-50 text-brand-700"
        />
        <EmployeeStat
          icon={Crown}
          label="Admins"
          value={totals.admins}
          tone="bg-amber-50 text-amber-700"
        />
        <EmployeeStat
          icon={ShoppingCart}
          label="Cashiers"
          value={totals.cashiers}
          tone="bg-sky-50 text-sky-700"
        />
        <EmployeeStat
          icon={ChefHat}
          label="Kitchen staff"
          value={totals.kitchen}
          tone="bg-orange-50 text-orange-700"
        />
      </div>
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
              {users.map((u) => {
                const RoleIcon = ROLE_ICON[u.role];
                const initials = u.name
                  .split(" ")
                  .map((s) => s[0])
                  .filter(Boolean)
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();
                return (
                  <TableRow key={u.id} className="transition-colors hover:bg-brand-50/40">
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold",
                            ROLE_AVATAR[u.role],
                          )}
                        >
                          {initials || "?"}
                        </span>
                        <span>{u.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">{u.email}</TableCell>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                          ROLE_STYLES[u.role],
                        )}
                      >
                        <RoleIcon className="h-3 w-3" />
                        {ROLE_LABELS[u.role]}
                      </span>
                    </TableCell>
                    <TableCell>
                      {u.active ? (
                        <Badge variant="success" className="gap-1">
                          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="muted" className="gap-1">
                          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          Inactive
                        </Badge>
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
                );
              })}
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

const ROLE_AVATAR: Record<Role, string> = {
  admin: "bg-amber-100 text-amber-800",
  manager: "bg-sky-100 text-sky-800",
  cashier: "bg-brand-100 text-brand-800",
  kitchen: "bg-orange-100 text-orange-800",
};

const ROLE_ICON: Record<Role, LucideIcon> = {
  admin: Crown,
  manager: ShieldCheck,
  cashier: ShoppingCart,
  kitchen: ChefHat,
};

function EmployeeStat({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  tone: string;
}) {
  return (
    <Card className="hover-lift">
      <CardContent className="flex items-center gap-3 p-4">
        <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", tone)}>
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="text-xl font-bold text-slate-900">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// Reference unused UserCog so tree-shaking keeps it; will be used by Settings hint badges.
// (UserCog is now consumed by the PageHeader icon above.)
