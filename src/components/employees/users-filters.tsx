"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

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
    <form
      onSubmit={(e) => e.preventDefault()}
      className="flex flex-wrap items-end gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        <span>Filter by Position</span>
        <select
          name="role"
          value={role}
          disabled={pending}
          onChange={(e) => navigate({ role: e.target.value })}
          className="h-10 min-w-[180px] rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
        >
          <option value="">-- All --</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r as Role]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        <span>Show entries</span>
        <select
          name="limit"
          value={String(limit)}
          disabled={pending}
          onChange={(e) => navigate({ limit: e.target.value })}
          className="h-10 min-w-[120px] rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 disabled:opacity-50"
        >
          {LIMIT_OPTIONS.map((n) => (
            <option key={n} value={String(n)}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
