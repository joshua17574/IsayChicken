"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

const LIMIT_OPTIONS = [10, 25, 50, 100];

export function ProductFilters({
  categories,
  category,
  limit,
}: {
  categories: string[];
  category: string;
  limit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function update(next: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value === "" || value === "0") params.delete(key);
      else params.set(key, value);
    }
    params.set("page", "1");
    startTransition(() => {
      router.replace(`?${params.toString()}`);
    });
  }

  return (
    <form className="mb-3 flex flex-wrap items-center gap-4 text-sm">
      <label className="flex items-center gap-2">
        <span>Filter by Category:</span>
        <select
          name="category"
          value={category}
          onChange={(e) => update({ category: e.target.value })}
          disabled={isPending}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          <option value="">-- All --</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        <span>Show</span>
        <select
          name="limit"
          value={String(limit)}
          onChange={(e) => update({ limit: e.target.value })}
          disabled={isPending}
          className="rounded border border-slate-300 bg-white px-2 py-1 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          {LIMIT_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span>entries</span>
      </label>
    </form>
  );
}
