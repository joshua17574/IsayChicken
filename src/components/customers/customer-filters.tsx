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

const LIMIT_OPTIONS = [25, 50, 100, 200];

export function CustomerFilters({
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
      router.replace(`/customers${query ? `?${query}` : ""}`);
    });
  }

  return (
    <Toolbar as="form">
      <ToolbarField label="Filter by name" htmlFor="customer-name-filter">
        <Select
          value={currentName || "__all__"}
          disabled={pending}
          onValueChange={(value) =>
            updateParam("name", value === "__all__" ? "" : value)
          }
        >
          <SelectTrigger id="customer-name-filter" className="w-[220px]">
            <SelectValue placeholder="All customers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">All customers</SelectItem>
            {names.map((n) => (
              <SelectItem key={n} value={n}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </ToolbarField>
      <ToolbarField label="Show" htmlFor="customer-limit-filter">
        <Select
          value={String(currentLimit)}
          disabled={pending}
          onValueChange={(value) => updateParam("limit", value)}
        >
          <SelectTrigger id="customer-limit-filter" className="w-[110px]">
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
