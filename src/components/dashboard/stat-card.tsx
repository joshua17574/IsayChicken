import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Accent = "brand" | "amber" | "blue" | "rose" | "violet";

const ACCENT_STYLES: Record<
  Accent,
  { icon: string; ring: string; surface: string }
> = {
  brand: {
    icon: "bg-brand-600 text-white shadow-brand-600/20",
    ring: "ring-brand-100",
    surface: "bg-gradient-to-br from-brand-50/80 to-white",
  },
  amber: {
    icon: "bg-amber-500 text-white shadow-amber-500/20",
    ring: "ring-amber-100",
    surface: "bg-gradient-to-br from-amber-50/80 to-white",
  },
  blue: {
    icon: "bg-sky-500 text-white shadow-sky-500/20",
    ring: "ring-sky-100",
    surface: "bg-gradient-to-br from-sky-50/80 to-white",
  },
  rose: {
    icon: "bg-rose-500 text-white shadow-rose-500/20",
    ring: "ring-rose-100",
    surface: "bg-gradient-to-br from-rose-50/80 to-white",
  },
  violet: {
    icon: "bg-violet-500 text-white shadow-violet-500/20",
    ring: "ring-violet-100",
    surface: "bg-gradient-to-br from-violet-50/80 to-white",
  },
};

export function StatCard({
  label,
  value,
  icon: Icon,
  accent = "brand",
  hint,
  trend,
  trendLabel,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  accent?: Accent;
  hint?: string;
  trend?: number | null;
  trendLabel?: string;
}) {
  const styles = ACCENT_STYLES[accent];
  const trendPositive = trend != null && trend >= 0;

  return (
    <Card
      className={cn(
        "group overflow-hidden border-slate-200/70 ring-1 transition-all hover:-translate-y-0.5 hover:shadow-md",
        styles.ring,
        styles.surface,
      )}
    >
      <CardContent className="flex items-start justify-between gap-3 p-4 sm:gap-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground sm:text-[11px]">
            {label}
          </p>
          <p className="mt-2 truncate text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-[28px]">
            {value}
          </p>
          {trend != null && (
            <div
              className={cn(
                "mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                trendPositive
                  ? "bg-brand-50 text-brand-700"
                  : "bg-rose-50 text-rose-700",
              )}
            >
              {trendPositive ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(trend).toFixed(0)}%
              {trendLabel && (
                <span className="font-medium text-slate-500"> {trendLabel}</span>
              )}
            </div>
          )}
          {hint && !trend && (
            <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">
              {hint}
            </p>
          )}
        </div>
        <div
          aria-hidden
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-md ring-1 ring-white/40 transition-transform group-hover:-rotate-3 group-hover:scale-105 sm:h-12 sm:w-12",
            styles.icon,
          )}
        >
          <Icon className="h-5 w-5 sm:h-[22px] sm:w-[22px]" />
        </div>
      </CardContent>
    </Card>
  );
}
