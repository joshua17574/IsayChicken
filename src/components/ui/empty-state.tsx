import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  tone = "brand",
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  tone?: "brand" | "amber" | "slate" | "rose";
}) {
  const toneMap = {
    brand: "bg-brand-50 text-brand-700 ring-brand-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
  } as const;
  return (
    <div
      className={cn(
        "relative flex flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border border-dashed border-slate-200 bg-gradient-to-b from-white to-slate-50/60 p-10 text-center",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-16 h-32 bg-brand-100/30 blur-3xl"
      />
      {Icon && (
        <div
          className={cn(
            "relative flex h-14 w-14 items-center justify-center rounded-2xl ring-1",
            toneMap[tone],
          )}
        >
          <Icon className="h-7 w-7" />
        </div>
      )}
      <div className="relative space-y-1">
        <p className="text-base font-semibold text-slate-900">{title}</p>
        {description && (
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action && <div className="relative">{action}</div>}
    </div>
  );
}
