"use client";

import { Filter, RotateCcw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Toolbar,
  ToolbarActions,
  ToolbarField,
  ToolbarSearch,
} from "@/components/ui/toolbar";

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
    <Toolbar as="form" className="no-print">
      <form onSubmit={apply} className="contents">
        <ToolbarField label="Search product" htmlFor="stock-search">
          <ToolbarSearch
            id="stock-search"
            type="text"
            value={form.search}
            onChange={(e) => setForm({ ...form, search: e.target.value })}
            placeholder={placeholder ?? "Search by product name"}
            containerClassName="w-64"
          />
        </ToolbarField>
        <ToolbarField label="Start date" htmlFor="stock-start">
          <Input
            id="stock-start"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            className="w-44"
          />
        </ToolbarField>
        <ToolbarField label="End date" htmlFor="stock-end">
          <Input
            id="stock-end"
            type="date"
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            className="w-44"
          />
        </ToolbarField>
        <ToolbarActions>
          <Button type="submit" disabled={pending}>
            <Filter className="h-4 w-4" /> Filter
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={reset}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
        </ToolbarActions>
      </form>
    </Toolbar>
  );
}
