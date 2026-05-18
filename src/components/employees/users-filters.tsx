"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toolbar, ToolbarField } from "@/components/ui/toolbar";
import { ROLES, ROLE_LABELS, type Role } from "@/lib/constants";

const LIMIT_OPTIONS = [10, 25, 50, 100] as const;

export function UsersFilters({
  role,
  limit,
}: {
  role: string;
  limit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function navigate(next: Partial<{ role: string; limit: string }>) {
    const params = new URLSearchParams(searchParams.toString());
    const merged = {
      role: next.role ?? role,
      limit: next.limit ?? String(limit),
    };
    if (merged.role) params.set("role", merged.role);
    else params.delete("role");
    if (merged.limit && merged.limit !== "10") params.set("limit", merged.limit);
    else params.delete("limit");
    params.delete("page");
    startTransition(() => {
      router.replace(
        `/employees${params.size ? `?${params.toString()}` : ""}`,
      );
    });
  }

  return (
    <Toolbar as="form">
      <ToolbarField label="Filter by position" htmlFor="users-role-filter">
        <Select
          value={role || "__all__"}
          disabled={pending}
          onValueChange={(value) =>
            navigate({ role: value === "__all__" ? "" : value })
          }
        >
          <SelectTrigger id="users-role-filter" className="w-[200px]">
            <SelectValue placeholder="All positions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All positions</SelectItem>
            {ROLES.map((r) => (
              <SelectItem key={r} value={r}>
                {ROLE_LABELS[r as Role]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
      <ToolbarField label="Show" htmlFor="users-limit-filter">
        <Select
          value={String(limit)}
          disabled={pending}
          onValueChange={(value) => navigate({ limit: value })}
        >
          <SelectTrigger id="users-limit-filter" className="w-[120px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIMIT_OPTIONS.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} rows
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
    </Toolbar>
  );
}
