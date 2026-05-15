"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";

import { cn } from "@/lib/utils";

const TAB_KEYS = ["all", "pending", "preparing", "ready", "completed", "cancelled"] as const;
type TabKey = (typeof TAB_KEYS)[number];

export function OrdersTabs({
  active,
  counts,
  labels,
}: {
  active: TabKey;
  counts: Record<TabKey, number>;
  labels: Record<TabKey, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setStatus(next: TabKey) {
    const params = new URLSearchParams(Array.from(searchParams.entries()));
    if (next === "all") params.delete("status");
    else params.set("status", next);
    params.delete("page");
    const query = params.toString();
    router.push(`${pathname}${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex h-auto flex-nowrap gap-1 rounded-xl bg-slate-100/80 p-1">
        {TAB_KEYS.map((tab) => (
          <button
            type="button"
            key={tab}
            onClick={() => setStatus(tab)}
            className={cn(
              "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
              active === tab
                ? "bg-white text-brand-700 shadow-sm"
                : "text-slate-600 hover:text-brand-700",
            )}
          >
            {labels[tab]}
            <span className="ml-0.5 rounded-full bg-slate-200 px-1.5 text-[10px] font-bold text-slate-700">
              {counts[tab].toLocaleString()}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
