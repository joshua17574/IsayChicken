"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import type { CustomerPaymentSummaryType } from "@/types";

const TYPES: CustomerPaymentSummaryType[] = ["All", "Outlet", "Sale", "Credit"];

export function PaymentSummaryFilters({
  type,
  search,
}: {
  type: CustomerPaymentSummaryType;
  search: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(search);

  function pickType(next: CustomerPaymentSummaryType) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "All") params.delete("type");
    else params.set("type", next);
    params.delete("page");
    startTransition(() => {
      router.replace(`/payments${params.size ? `?${params.toString()}` : ""}`);
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (searchInput) params.set("search", searchInput);
    else params.delete("search");
    params.delete("page");
    startTransition(() => {
      router.replace(`/payments${params.size ? `?${params.toString()}` : ""}`);
    });
  }

  function reset() {
    setSearchInput("");
    startTransition(() => {
      router.replace("/payments");
    });
  }

  return (
    <div className="space-y-3 no-print">
      <div className="flex flex-wrap items-center gap-2">
        {TYPES.map((value) => {
          const active = value === type;
          return (
            <button
              key={value}
              type="button"
              onClick={() => pickType(value)}
              disabled={pending}
              className={[
                "inline-flex h-9 items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors disabled:opacity-50",
                active
                  ? "border-blue-600 bg-blue-600 text-white shadow-sm hover:bg-blue-700"
                  : "border-blue-200 bg-white text-blue-700 hover:bg-blue-50",
              ].join(" ")}
            >
              {value}
            </button>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-center gap-2"
        style={{ maxWidth: 480 }}
      >
        <input
          type="text"
          name="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search customer name..."
          className="block h-10 w-full max-w-xs flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
        >
          Search
        </button>
        {search ? (
          <button
            type="button"
            onClick={reset}
            disabled={pending}
            className="h-10 rounded-md bg-slate-500 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-600 disabled:opacity-50"
          >
            Reset
          </button>
        ) : null}
      </form>
    </div>
  );
}
