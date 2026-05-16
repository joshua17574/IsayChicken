"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import type { SerializedProduct } from "@/types";

export function HistoryFilters({
  startDate,
  endDate,
  slicedProductId,
  limit,
  products,
}: {
  startDate: string;
  endDate: string;
  slicedProductId: string;
  limit: number;
  products: SerializedProduct[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    startDate,
    endDate,
    slicedProductId,
    limit: String(limit),
  });

  function navigate(next: Partial<typeof form>) {
    const merged = { ...form, ...next };
    setForm(merged);
    const params = new URLSearchParams(searchParams.toString());
    const map: Record<string, string> = {
      start_date: merged.startDate,
      end_date: merged.endDate,
      product_id: merged.slicedProductId,
      limit: merged.limit,
    };
    for (const [key, value] of Object.entries(map)) {
      if (value && value !== "0") params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    startTransition(() => {
      router.replace(
        `/slicing/history${params.size ? `?${params.toString()}` : ""}`,
      );
    });
  }

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate({});
  }

  function reset() {
    setForm({
      startDate: "",
      endDate: "",
      slicedProductId: "0",
      limit: "50",
    });
    startTransition(() => {
      router.replace("/slicing/history");
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm no-print">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <strong className="text-sm font-semibold text-slate-900">
          Filter Slice History
        </strong>
      </div>
      <form onSubmit={apply} className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Show
            </label>
            <select
              value={form.limit}
              onChange={(e) => navigate({ limit: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Sliced Product
            </label>
            <select
              value={form.slicedProductId || "0"}
              onChange={(e) => navigate({ slicedProductId: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="0">All</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              From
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
              To
            </label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="flex flex-wrap items-end gap-2 md:col-span-3">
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
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 flex-1 rounded-md bg-emerald-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
            >
              Print
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
