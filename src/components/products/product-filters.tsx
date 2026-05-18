"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toolbar, ToolbarField } from "@/components/ui/toolbar";

const LIMIT_OPTIONS = [10, 25, 50, 100];

export function ProductFilters({
  categories,
  category,
  limit,
}: {
  categories: string[];
  category: string;
  limit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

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

  return (
    <Toolbar as="form">
      <ToolbarField label="Filter by category" htmlFor="product-category-filter">
        <Select
          value={category || "__all__"}
          disabled={isPending}
          onValueChange={(value) =>
            update({ category: value === "__all__" ? "" : value })
          }
        >
          <SelectTrigger id="product-category-filter" className="w-[220px]">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
      <ToolbarField label="Show" htmlFor="product-limit-filter">
        <Select
          value={String(limit)}
          disabled={isPending}
          onValueChange={(value) => update({ limit: value })}
        >
          <SelectTrigger id="product-limit-filter" className="w-[110px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIMIT_OPTIONS.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} rows
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
    </Toolbar>
  );
}
