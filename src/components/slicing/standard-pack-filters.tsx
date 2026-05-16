"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

const DEFAULT_SIZE_TYPES = ["-", "OS1", "OS2", "OS3", "OS4"];

export function StandardPackFilters({
  chickenSizeType,
  limit,
  sizeTypes,
}: {
  chickenSizeType: string;
  limit: number;
  sizeTypes: string[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const allTypes = Array.from(
    new Set([...DEFAULT_SIZE_TYPES, ...sizeTypes]),
  ).sort((a, b) => a.localeCompare(b));

  function update(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    params.delete("page");
    startTransition(() => {
      router.replace(
        `/slicing/standard-packs${params.size ? `?${params.toString()}` : ""}`,
      );
    });
  }

  function reset() {
    startTransition(() => {
      router.replace("/slicing/standard-packs");
    });
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm no-print">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <strong className="text-sm font-semibold text-slate-900">
          Filter Standard Packing
        </strong>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Chicken Size Type
            </label>
            <select
              value={chickenSizeType}
              onChange={(e) => update("size_type", e.target.value)}
              disabled={pending}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="">All</option>
              {allTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Show
            </label>
            <select
              value={String(limit)}
              onChange={(e) => update("limit", e.target.value)}
              disabled={pending}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </select>
          </div>
          <div className="flex flex-wrap items-end gap-2 md:col-span-3">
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
      </div>
    </div>
  );
}
