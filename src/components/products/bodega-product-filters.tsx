"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Toolbar,
  ToolbarActions,
  ToolbarField,
  ToolbarSearch,
} from "@/components/ui/toolbar";

const LIMIT_OPTIONS = [10, 25, 50, 100];

export function BodegaProductFilters({
  categories,
  search,
  category,
  limit,
}: {
  categories: string[];
  search: string;
  category: string;
  limit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(search);
  // Reset the controlled input when the URL-derived `search` prop changes
  // (e.g. user clears filters, hits back). Adjust state during render instead
  // of in an effect: https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes
  const [lastSyncedSearch, setLastSyncedSearch] = useState(search);
  if (search !== lastSyncedSearch) {
    setLastSyncedSearch(search);
    setSearchInput(search);
  }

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

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    update({ product_name: searchInput });
  }

  return (
    <Toolbar as="form">
      <form onSubmit={handleSubmit} className="contents">
        <ToolbarField label="Search product" htmlFor="bodega-search-input">
          <ToolbarSearch
            id="bodega-search-input"
            name="product_name"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Enter keyword..."
            containerClassName="w-56"
          />
        </ToolbarField>
        <ToolbarField label="Category" htmlFor="bodega-category-filter">
          <Select
            value={category || "__all__"}
            disabled={isPending}
            onValueChange={(value) =>
              update({ category_id: value === "__all__" ? "" : value })
            }
          >
            <SelectTrigger id="bodega-category-filter" className="w-[200px]">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ToolbarField>
        <ToolbarField label="Show" htmlFor="bodega-limit-filter">
          <Select
            value={String(limit)}
            disabled={isPending}
            onValueChange={(value) => update({ limit: value })}
          >
            <SelectTrigger id="bodega-limit-filter" className="w-[110px]">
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
        <ToolbarActions>
          <Button type="submit" disabled={isPending}>
            Search
          </Button>
        </ToolbarActions>
      </form>
    </Toolbar>
  );
}
