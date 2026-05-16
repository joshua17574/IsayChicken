"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

const LIMIT_OPTIONS = [10, 25, 50, 100];

export function CategoryFilters({
  names,
  currentName,
  currentLimit,
}: {
  names: string[];
  currentName: string;
  currentLimit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(Array.from(searchParams.entries()));
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      router.replace(`/categories${query ? `?${query}` : ""}`);
    });
  }

  return (
    <form
      className="mb-3 flex flex-wrap items-center gap-4"
      onSubmit={(e) => e.preventDefault()}
    >
      <label className="flex items-center gap-2 text-sm text-slate-700">
        Filter by Name:
        <select
          name="name"
          value={currentName}
          onChange={(e) => updateParam("name", e.target.value)}
          disabled={pending}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
        >
          <option value="">-- All --</option>
          {names.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        Show
        <select
          name="limit"
          value={currentLimit}
          onChange={(e) => updateParam("limit", e.target.value)}
          disabled={pending}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-400"
        >
          {LIMIT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
        entries
      </label>
    </form>
  );
}
