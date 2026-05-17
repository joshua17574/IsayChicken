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
import { DeactivateUserButton } from "@/components/employees/deactivate-user-button";
import { DeleteUserButton } from "@/components/employees/delete-user-button";
import { UserForm } from "@/components/employees/user-form";
import { UsersFilters } from "@/components/employees/users-filters";
import { UsersPagination } from "@/components/employees/users-pagination";
import { getCurrentUser } from "@/lib/auth";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { isDbConfigured } from "@/lib/mongodb";
import { formatShortDate } from "@/lib/utils";
import { listUsers, listUsersPaged } from "@/server/users";

export const dynamic = "force-dynamic";

const ALLOWED_LIMITS = new Set([10, 25, 50, 100]);

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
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

  const params = await searchParams;
  const roleParam = (params.role ?? "").trim();
  const role = (ROLES as readonly string[]).includes(roleParam) ? roleParam : "";
  const parsedLimit = Number(params.limit ?? "10");
  const limit = ALLOWED_LIMITS.has(parsedLimit) ? parsedLimit : 10;
  const parsedPage = Number(params.page ?? "1");
  const page =
    Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;

  const [allUsers, pageResult] = await Promise.all([
    listUsers(),
    listUsersPaged({ role, page, limit }),
  ]);
  const totals = {
    all: allUsers.length,
    active: allUsers.filter((u) => u.active).length,
    admins: allUsers.filter((u) => u.role === "admin").length,
    cashiers: allUsers.filter((u) => u.role === "cashier").length,
    kitchen: allUsers.filter((u) => u.role === "kitchen").length,
  };
  const users = pageResult.items;
  const startIndex = (pageResult.page - 1) * pageResult.limit;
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
      <UsersFilters role={role} limit={limit} />

      <Card>
        <CardContent className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-900">All User Info</h3>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                {pageResult.total} {pageResult.total === 1 ? "user" : "users"}
                {role ? ` · ${ROLE_LABELS[role as Role]}` : ""}
              </span>
              <UserForm
                trigger={
                  <Button size="sm">
                    <Plus className="h-4 w-4" /> Add New
                  </Button>
                }
              />
            </div>
          </div>
          {users.length === 0 ? (
            <EmptyState
              icon={Users}
              title={role ? "No users match this filter" : "No users yet"}
              description={
                role
                  ? "Try clearing the position filter or pick a different role."
                  : "Add a user to get started."
              }
              className="m-6"
            />
          ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">#</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u, idx) => {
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
                    <TableCell className="text-xs text-muted-foreground">
                      {startIndex + idx + 1}
                    </TableCell>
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
                    <TableCell className="text-sm text-slate-700">@{u.username}</TableCell>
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
                      <div className="flex items-center justify-end gap-1">
                        <UserForm
                          user={u}
                          trigger={
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit user"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          }
                        />
                        <DeactivateUserButton
                          userId={u.id}
                          userName={u.name}
                          disabled={!u.active || u.id === me.id}
                        />
                        <DeleteUserButton
                          userId={u.id}
                          userName={u.name}
                          username={u.username}
                          disabled={u.id === me.id}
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

      <UsersPagination page={pageResult.page} totalPages={pageResult.totalPages} />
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
