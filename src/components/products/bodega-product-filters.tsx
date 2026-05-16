"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

const LIMIT_OPTIONS = [10, 25, 50, 100];

export function BodegaProductFilters({
  categories,
  search,
  category,
  limit,
}: {
  categories: string[];
  search: string;
  category: string;
  limit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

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

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    update({ product_name: searchInput });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-3 flex flex-wrap items-end gap-4 text-sm"
    >
      <label className="flex flex-col gap-1">
        <span>Search Product</span>
        <input
          type="text"
          name="product_name"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Enter keyword..."
          className="w-48 rounded border border-slate-300 bg-white px-2 py-1 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span>Category</span>
        <select
          name="category_id"
          value={category}
          onChange={(e) => update({ category_id: e.target.value })}
          disabled={isPending}
          className="w-48 rounded border border-slate-300 bg-white px-2 py-1 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        >
          <option value="">All</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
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
        <span className="sr-only">entries</span>
      </label>
      <button
        type="submit"
        disabled={isPending}
        className="inline-flex items-center rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
      >
        Search
      </button>
    </form>
  );
}
