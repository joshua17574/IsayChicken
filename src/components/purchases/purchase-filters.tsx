"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

export function PurchaseFilters({
  dateFrom,
  dateTo,
  minTotal,
  maxTotal,
}: {
  dateFrom: string;
  dateTo: string;
  minTotal: string;
  maxTotal: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    dateFrom,
    dateTo,
    minTotal,
    maxTotal,
  });

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const next: Record<string, string> = {
      date_from: form.dateFrom,
      date_to: form.dateTo,
      min_total: form.minTotal,
      max_total: form.maxTotal,
    };
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    startTransition(() => {
      router.replace(`/purchases${params.size ? `?${params.toString()}` : ""}`);
    });
  }

  function reset() {
    setForm({ dateFrom: "", dateTo: "", minTotal: "", maxTotal: "" });
    startTransition(() => {
      router.replace("/purchases");
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <strong className="text-sm font-semibold text-slate-900">
          Filter Purchases
        </strong>
      </div>
      <form onSubmit={apply} className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Date From
            </label>
            <input
              type="date"
              value={form.dateFrom}
              onChange={(e) => setForm({ ...form, dateFrom: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Date To
            </label>
            <input
              type="date"
              value={form.dateTo}
              onChange={(e) => setForm({ ...form, dateTo: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Minimum Total
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={form.minTotal}
              onChange={(e) => setForm({ ...form, minTotal: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Maximum Total
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={form.maxTotal}
              onChange={(e) => setForm({ ...form, maxTotal: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="flex items-end gap-2 md:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 flex-1 rounded-md bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              Apply
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={pending}
              className="h-10 flex-1 rounded-md bg-slate-500 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-600 disabled:opacity-50"
            >
              Reset
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
