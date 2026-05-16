"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

export function DeliveryFilters({
  dateFrom,
  dateTo,
  codeNumber,
  receiptNumber,
}: {
  dateFrom: string;
  dateTo: string;
  codeNumber: string;
  receiptNumber: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    dateFrom,
    dateTo,
    codeNumber,
    receiptNumber,
  });

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const next: Record<string, string> = {
      date_from: form.dateFrom,
      date_to: form.dateTo,
      code_number: form.codeNumber,
      receipt_number: form.receiptNumber,
    };
    for (const [key, value] of Object.entries(next)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.delete("page");
    startTransition(() => {
      router.replace(`/deliveries${params.size ? `?${params.toString()}` : ""}`);
    });
  }

  function reset() {
    setForm({ dateFrom: "", dateTo: "", codeNumber: "", receiptNumber: "" });
    startTransition(() => {
      router.replace("/deliveries");
    });
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white shadow-sm no-print">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <strong className="text-sm font-semibold text-slate-900">
          Filter Deliveries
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
              Code Number
            </label>
            <input
              type="text"
              value={form.codeNumber}
              onChange={(e) => setForm({ ...form, codeNumber: e.target.value })}
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Receipt Number
            </label>
            <input
              type="text"
              value={form.receiptNumber}
              onChange={(e) =>
                setForm({ ...form, receiptNumber: e.target.value })
              }
              className="block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <div className="flex flex-wrap items-end gap-2 md:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 flex-1 rounded-md bg-blue-600 px-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              Filter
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
              onClick={handlePrint}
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
