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

export function CategoryFilters({
  names,
  currentName,
  currentLimit,
}: {
  names: string[];
  currentName: string;
  currentLimit: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function updateParam(key: string, value: string) {
    const params = new URLSearchParams(Array.from(searchParams.entries()));
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.delete("page");
    const query = params.toString();
    startTransition(() => {
      router.replace(`/categories${query ? `?${query}` : ""}`);
    });
  }

  return (
    <Toolbar as="form">
      <ToolbarField label="Filter by name" htmlFor="category-name-filter">
        <Select
          value={currentName || "__all__"}
          disabled={pending}
          onValueChange={(value) =>
            updateParam("name", value === "__all__" ? "" : value)
          }
        >
          <SelectTrigger id="category-name-filter" className="w-[220px]">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All categories</SelectItem>
            {names.map((n) => (
              <SelectItem key={n} value={n}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
      <ToolbarField label="Show" htmlFor="category-limit-filter">
        <Select
          value={String(currentLimit)}
          disabled={pending}
          onValueChange={(value) => updateParam("limit", value)}
        >
          <SelectTrigger id="category-limit-filter" className="w-[110px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LIMIT_OPTIONS.map((opt) => (
              <SelectItem key={opt} value={String(opt)}>
                {opt} rows
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
    </Toolbar>
  );
}
