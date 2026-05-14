import { Check, ChefHat, Clock, X, Sparkles } from "lucide-react";

import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const STYLES: Record<
  OrderStatus,
  { className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  pending: {
    className: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
  },
  preparing: {
    className: "border-orange-200 bg-orange-50 text-orange-800",
    icon: ChefHat,
  },
  ready: {
    className: "border-sky-200 bg-sky-50 text-sky-800",
    icon: Sparkles,
  },
  completed: {
    className: "border-brand-200 bg-brand-50 text-brand-800",
    icon: Check,
  },
  cancelled: {
    className: "border-rose-200 bg-rose-50 text-rose-800",
    icon: X,
  },
};

export function OrderStatusBadge({
  status,
  className,
  size = "sm",
}: {
  status: OrderStatus;
  className?: string;
  size?: "sm" | "md";
}) {
  const style = STYLES[status];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border font-medium",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm",
        style.className,
        className,
      )}
    >
      <Icon className={cn(size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5")} />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
