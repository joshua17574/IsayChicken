"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, ChevronsUpDown, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { searchCustomers } from "@/server/customers";
import type { SerializedCustomer } from "@/types";

export function CustomerPicker({
  value,
  onChange,
}: {
  value: { id: string | null; name: string };
  onChange: (next: { id: string | null; name: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SerializedCustomer[]>([]);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(() => {
      const q = query.trim();
      if (!q) {
        setResults([]);
        return;
      }
      startTransition(() => {
        searchCustomers(q, 25)
          .then((rows) => setResults(rows))
          .catch(() => setResults([]));
      });
    }, 200);
    return () => clearTimeout(handle);
  }, [open, query]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
        >
          <span className="flex items-center gap-2 truncate">
            <User className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{value.name || "Walk-in customer"}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        className="w-[--radix-popover-trigger-width] p-0"
      >
        <div className="border-b p-2">
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customers by name or phone…"
            className="h-9"
          />
        </div>
        <div className="max-h-72 overflow-y-auto p-1">
          <button
            type="button"
            onClick={() => {
              onChange({ id: null, name: "" });
              setOpen(false);
            }}
            className={cn(
              "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm hover:bg-slate-100",
              value.id === null && "bg-brand-50 text-brand-700",
            )}
          >
            <span>Walk-in customer</span>
            {value.id === null && <Check className="h-4 w-4" />}
          </button>
          {results.length === 0 && query.trim() ? (
            <p className="px-2.5 py-3 text-xs text-muted-foreground">
              No matching customers.
            </p>
          ) : null}
          {results.length === 0 && !query.trim() ? (
            <p className="px-2.5 py-3 text-xs text-muted-foreground">
              Start typing to search customers.
            </p>
          ) : null}
          {results.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onChange({ id: c.id, name: c.name });
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm hover:bg-slate-100",
                value.id === c.id && "bg-brand-50 text-brand-700",
              )}
            >
              <div className="flex flex-col items-start">
                <span className="font-medium">{c.name}</span>
                {c.phone ? (
                  <span className="text-xs text-muted-foreground">
                    {c.phone}
                  </span>
                ) : null}
              </div>
              {value.id === c.id && <Check className="h-4 w-4" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
