"use client";

import { Search, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProductionRunsFilters({
  search,
  startDate,
  endDate,
}: {
  search: string;
  startDate: string;
  endDate: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [form, setForm] = useState({ search, startDate, endDate });

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    const map: Record<string, string> = {
      search: form.search,
      startDate: form.startDate,
      endDate: form.endDate,
    };
    for (const [key, value] of Object.entries(map)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(`/production?${params.toString()}`);
  }

  function reset() {
    setForm({ search: "", startDate: "", endDate: "" });
    router.push("/production");
  }

  return (
    <form
      onSubmit={apply}
      className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-12"
    >
      <div className="md:col-span-5">
        <Label className="text-xs">Search recipe</Label>
        <Input
          type="search"
          placeholder="Recipe name..."
          value={form.search}
          onChange={(e) => setForm({ ...form, search: e.target.value })}
        />
      </div>
      <div className="md:col-span-3">
        <Label className="text-xs">Start date</Label>
        <Input
          type="date"
          value={form.startDate}
          onChange={(e) => setForm({ ...form, startDate: e.target.value })}
        />
      </div>
      <div className="md:col-span-2">
        <Label className="text-xs">End date</Label>
        <Input
          type="date"
          value={form.endDate}
          onChange={(e) => setForm({ ...form, endDate: e.target.value })}
        />
      </div>
      <div className="flex items-end gap-2 md:col-span-2">
        <Button type="submit" className="w-full">
          <Search className="h-4 w-4" /> Apply
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={reset}
          title="Reset filters"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
