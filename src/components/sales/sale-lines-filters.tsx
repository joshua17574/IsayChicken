"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

function toggleValue(list: string[], value: string): string[] {
  if (list.includes(value)) return list.filter((v) => v !== value);
  return [...list, value];
}

export function SaleLinesFilters({
  startDate,
  endDate,
  receiptNumber,
  customerName,
  categories,
  products,
  availableCategories,
  availableProducts,
}: {
  startDate: string;
  endDate: string;
  receiptNumber: string;
  customerName: string;
  categories: string[];
  products: string[];
  availableCategories: string[];
  availableProducts: string[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    startDate,
    endDate,
    receiptNumber,
    customerName,
    categories,
    products,
  });

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const map: Record<string, string> = {
      start_date: form.startDate,
      end_date: form.endDate,
      receipt: form.receiptNumber,
      customer: form.customerName,
    };
    for (const [key, value] of Object.entries(map)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("categories");
    for (const value of form.categories) params.append("categories", value);
    params.delete("products");
    for (const value of form.products) params.append("products", value);
    params.delete("page");
    startTransition(() => {
      router.replace(
        `/sales/per-item${params.size ? `?${params.toString()}` : ""}`,
      );
    });
  }

  function reset() {
    setForm({
      startDate: "",
      endDate: "",
      receiptNumber: "",
      customerName: "",
      categories: [],
      products: [],
    });
    startTransition(() => {
      router.replace("/sales/per-item");
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm no-print">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
        <strong className="text-sm font-semibold text-slate-900">
          Summary of Sales (Whole + Bodega)
        </strong>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={reset}
            disabled={pending}
            className="h-9 rounded-md bg-slate-500 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-600 disabled:opacity-50"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 rounded-md bg-emerald-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700"
          >
            Print
          </button>
        </div>
      </div>
      <form onSubmit={apply} className="space-y-4 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Date From
            </label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Date To
            </label>
            <input
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Receipt Number
            </label>
            <input
              type="text"
              value={form.receiptNumber}
              onChange={(e) =>
                setForm({ ...form, receiptNumber: e.target.value })
              }
              placeholder="e.g. 0002331"
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Customer
            </label>
            <input
              type="text"
              value={form.customerName}
              onChange={(e) =>
                setForm({ ...form, customerName: e.target.value })
              }
              placeholder="Search by name"
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Category
            </label>
            <div className="max-h-44 overflow-auto rounded-md border border-slate-200 bg-white p-2">
              {availableCategories.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No categories available yet.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {availableCategories.map((c) => (
                    <li key={c}>
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.categories.includes(c)}
                          onChange={() =>
                            setForm({
                              ...form,
                              categories: toggleValue(form.categories, c),
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <span className="truncate">{c}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <small className="text-xs text-slate-500">
              Leave all unchecked to include every category.
            </small>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Product Name
            </label>
            <div className="max-h-44 overflow-auto rounded-md border border-slate-200 bg-white p-2">
              {availableProducts.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No products available yet.
                </p>
              ) : (
                <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {availableProducts.map((p) => (
                    <li key={p}>
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.products.includes(p)}
                          onChange={() =>
                            setForm({
                              ...form,
                              products: toggleValue(form.products, p),
                            })
                          }
                          className="h-4 w-4 rounded border-slate-300"
                        />
                        <span className="truncate">{p}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <small className="text-xs text-slate-500">
              Leave all unchecked to include every product.
            </small>
          </div>
        </div>

        <div>
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            Apply Filters
          </button>
        </div>
      </form>
    </div>
  );
}
