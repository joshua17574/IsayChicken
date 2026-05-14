import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Accent = "brand" | "amber" | "blue" | "rose" | "violet";

const ACCENT_STYLES: Record<
  Accent,
  {
    icon: string;
    ring: string;
    surface: string;
    glow: string;
    bar: string;
    text: string;
  }
> = {
  brand: {
    icon: "bg-gradient-to-br from-brand-600 to-brand-500 text-white",
    ring: "ring-brand-100",
    surface:
      "bg-[radial-gradient(circle_at_100%_0%,rgba(74,222,128,0.18),transparent_55%),linear-gradient(180deg,rgba(240,253,244,0.65),#ffffff)]",
    glow: "shadow-brand-glow",
    bar: "from-brand-500 to-emerald-400",
    text: "text-brand-700",
  },
  amber: {
    icon: "bg-gradient-to-br from-amber-500 to-orange-400 text-white",
    ring: "ring-amber-100",
    surface:
      "bg-[radial-gradient(circle_at_100%_0%,rgba(251,191,36,0.20),transparent_55%),linear-gradient(180deg,rgba(255,251,235,0.7),#ffffff)]",
    glow: "shadow-amber-glow",
    bar: "from-amber-500 to-orange-400",
    text: "text-amber-700",
  },
  blue: {
    icon: "bg-gradient-to-br from-sky-500 to-blue-500 text-white",
    ring: "ring-sky-100",
    surface:
      "bg-[radial-gradient(circle_at_100%_0%,rgba(56,189,248,0.18),transparent_55%),linear-gradient(180deg,rgba(240,249,255,0.7),#ffffff)]",
    glow: "shadow-[0_10px_30px_-10px_rgba(56,189,248,0.45)]",
    bar: "from-sky-500 to-blue-400",
    text: "text-sky-700",
  },
  rose: {
    icon: "bg-gradient-to-br from-rose-500 to-pink-500 text-white",
    ring: "ring-rose-100",
    surface:
      "bg-[radial-gradient(circle_at_100%_0%,rgba(244,63,94,0.18),transparent_55%),linear-gradient(180deg,rgba(255,241,242,0.7),#ffffff)]",
    glow: "shadow-rose-glow",
    bar: "from-rose-500 to-pink-400",
    text: "text-rose-700",
  },
  violet: {
    icon: "bg-gradient-to-br from-violet-500 to-purple-500 text-white",
    ring: "ring-violet-100",
    surface:
      "bg-[radial-gradient(circle_at_100%_0%,rgba(139,92,246,0.18),transparent_55%),linear-gradient(180deg,rgba(245,243,255,0.7),#ffffff)]",
    glow: "shadow-[0_10px_30px_-10px_rgba(139,92,246,0.45)]",
    bar: "from-violet-500 to-fuchsia-400",
    text: "text-violet-700",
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
  sparkline,
}: {
  label: string;
  value: React.ReactNode;
  icon: LucideIcon;
  accent?: Accent;
  hint?: string;
  trend?: number | null;
  trendLabel?: string;
  sparkline?: number[];
}) {
  const styles = ACCENT_STYLES[accent];
  const isFlat = trend != null && Math.abs(trend) < 0.5;
  const trendPositive = trend != null && trend >= 0;

  // Build a tiny CSS sparkline polyline if data provided
  const sparkPath = sparkline?.length
    ? buildSparkPath(sparkline, 80, 24)
    : null;

  return (
    <Card
      className={cn(
        "group relative overflow-hidden ring-1 transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg",
        styles.ring,
        styles.surface,
      )}
    >
      {/* Top accent bar */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-x-0 top-0 h-1 bg-gradient-to-r opacity-80 transition-opacity group-hover:opacity-100",
          styles.bar,
        )}
      />
      <CardContent className="relative flex items-start justify-between gap-4 p-5">
        <div className="min-w-0 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            {label}
          </p>
          <p className="font-display text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl">
            {value}
          </p>
          {trend != null && (
            <div
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold",
                isFlat
                  ? "border-slate-200 bg-slate-50 text-slate-600"
                  : trendPositive
                  ? "border-brand-200 bg-brand-50 text-brand-700"
                  : "border-rose-200 bg-rose-50 text-rose-700",
              )}
            >
              {isFlat ? (
                <Minus className="h-3 w-3" />
              ) : trendPositive ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {Math.abs(trend).toFixed(0)}%
              {trendLabel && (
                <span className="font-medium text-slate-500">
                  {" "}
                  {trendLabel}
                </span>
              )}
            </div>
          )}
          {hint && trend == null && (
            <p className="text-xs text-muted-foreground">{hint}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-3">
          <div
            className={cn(
              "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow transition-transform duration-300 group-hover:scale-105 group-hover:rotate-[-3deg]",
              styles.icon,
              styles.glow,
            )}
          >
            <Icon className="h-6 w-6" />
          </div>
          {sparkPath && (
            <svg
              viewBox="0 0 80 24"
              width={80}
              height={24}
              className="opacity-80"
              aria-hidden
            >
              <defs>
                <linearGradient
                  id={`spark-${accent}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="currentColor"
                    stopOpacity={0.35}
                  />
                  <stop
                    offset="100%"
                    stopColor="currentColor"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <path
                d={sparkPath.area}
                fill={`url(#spark-${accent})`}
                className={styles.text}
              />
              <path
                d={sparkPath.line}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={styles.text}
              />
            </svg>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function buildSparkPath(
  data: number[],
  width: number,
  height: number,
): { line: string; area: string } | null {
  if (data.length === 0) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const range = Math.max(max - min, 1);
  const stepX = data.length > 1 ? width / (data.length - 1) : 0;
  const points = data.map((v, i) => {
    const x = i * stepX;
    const y = height - ((v - min) / range) * height;
    return [x, isFinite(y) ? y : height] as const;
  });
  const line = points
    .map(([x, y], i) => (i === 0 ? `M${x},${y}` : `L${x},${y}`))
    .join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  return { line, area };
}
