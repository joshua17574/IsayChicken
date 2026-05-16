"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

export function StockMovementFilters({
  basePath,
  search,
  startDate,
  endDate,
  placeholder,
}: {
  basePath: string;
  search: string;
  startDate: string;
  endDate: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({ search, startDate, endDate });

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const map: Record<string, string> = {
      q: form.search,
      start: form.startDate,
      end: form.endDate,
    };
    for (const [key, value] of Object.entries(map)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    startTransition(() => {
      router.replace(`${basePath}${params.size ? `?${params.toString()}` : ""}`);
    });
  }

  function reset() {
    setForm({ search: "", startDate: "", endDate: "" });
    startTransition(() => {
      router.replace(basePath);
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm no-print">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <strong className="text-sm font-semibold text-slate-900">
          Filter
        </strong>
      </div>
      <form onSubmit={apply} className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Search Product
            </label>
            <input
              type="text"
              value={form.search}
              onChange={(e) => setForm({ ...form, search: e.target.value })}
              placeholder={placeholder ?? "Search by product name"}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Start Date
            </label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              End Date
            </label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="flex flex-wrap items-end gap-2 md:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 flex-1 rounded-md border border-blue-600 bg-white px-3 text-sm font-semibold text-blue-700 shadow-sm transition-colors hover:bg-blue-50 disabled:opacity-50"
            >
              Filter
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={pending}
              className="h-10 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Reset
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
