"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";

/**
 * URL-synced search box that debounces typing and resets the `page` query param.
 *
 * Used for products, orders, customers, inventory.
 */
export function UrlSearch({
  paramName = "q",
  placeholder = "Search…",
  className,
}: {
  paramName?: string;
  placeholder?: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initial = searchParams.get(paramName) ?? "";
  const [value, setValue] = useState(initial);
  const [, startTransition] = useTransition();
  const lastSent = useRef(initial);

  useEffect(() => {
    setValue(searchParams.get(paramName) ?? "");
    lastSent.current = searchParams.get(paramName) ?? "";
    // Sync if the user hits back/forward
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams.toString()]);

  useEffect(() => {
    if (value === lastSent.current) return;
    const handle = setTimeout(() => {
      const params = new URLSearchParams(Array.from(searchParams.entries()));
      if (value) params.set(paramName, value);
      else params.delete(paramName);
      params.delete("page");
      const query = params.toString();
      lastSent.current = value;
      startTransition(() => {
        router.replace(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
      });
    }, 250);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className={`relative w-full max-w-sm ${className ?? ""}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="pl-9"
      />
    </div>
  );
}
