import { Check, ChefHat, Clock, X, Sparkles } from "lucide-react";

import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<
  OrderStatus,
  {
    className: string;
    icon: React.ComponentType<{ className?: string }>;
    dot: string;
    pulse?: boolean;
  }
> = {
  pending: {
    className: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
    dot: "bg-amber-500",
    pulse: true,
  },
  preparing: {
    className: "border-orange-200 bg-orange-50 text-orange-800",
    icon: ChefHat,
    dot: "bg-orange-500",
    pulse: true,
  },
  ready: {
    className: "border-sky-200 bg-sky-50 text-sky-800",
    icon: Sparkles,
    dot: "bg-sky-500",
    pulse: true,
  },
  completed: {
    className: "border-brand-200 bg-brand-50 text-brand-800",
    icon: Check,
    dot: "bg-brand-500",
  },
  cancelled: {
    className: "border-rose-200 bg-rose-50 text-rose-800",
    icon: X,
    dot: "bg-rose-500",
  },
};

export function OrderStatusBadge({
  status,
  className,
  size = "sm",
  withIcon = true,
}: {
  status: OrderStatus;
  className?: string;
  size?: "sm" | "md";
  withIcon?: boolean;
}) {
  const style = STYLES[status];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-semibold shadow-sm",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        style.className,
        className,
      )}
    >
      {withIcon ? (
        <Icon className={cn(size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")} />
      ) : (
        <span className="relative flex h-2 w-2">
          {style.pulse && (
            <span
              className={cn(
                "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
                style.dot,
              )}
            />
          )}
          <span
            className={cn(
              "relative inline-flex h-2 w-2 rounded-full",
              style.dot,
            )}
          />
        </span>
      )}
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
