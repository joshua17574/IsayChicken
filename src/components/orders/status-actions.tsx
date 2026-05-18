"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "@/lib/constants";
import { updateOrderStatus } from "@/server/orders";

export function StatusActions({
  id,
  current,
}: {
  id: string;
  current: OrderStatus;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);

  async function setStatus(status: OrderStatus) {
    setLoading(status);
    try {
      const result = await updateOrderStatus(id, status);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Order marked as ${ORDER_STATUS_LABELS[status]}`);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Update failed";
      toast.error(message);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {ORDER_STATUSES.map((s) => (
        <Button
          key={s}
          size="sm"
          variant={s === current ? "default" : "outline"}
          onClick={() => setStatus(s)}
          disabled={loading !== null}
        >
          {ORDER_STATUS_LABELS[s]}
        </Button>
      ))}
    </div>
  );
}
