import { Badge } from "@/components/ui/badge";
import {
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/constants";

const variantByStatus: Record<
  OrderStatus,
  "default" | "secondary" | "destructive" | "success" | "warning" | "muted"
> = {
  pending: "warning",
  preparing: "secondary",
  ready: "success",
  completed: "default",
  cancelled: "destructive",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <Badge variant={variantByStatus[status]} className="capitalize">
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}
