"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/constants";
import {
  asMoney,
  fromDecimalString,
  sub,
  toDecimalString,
} from "@/lib/money";
import { formatCurrency } from "@/lib/utils";
import { markOrderPaid } from "@/server/orders";

function moneyInputOrZero(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return fromDecimalString("0");
  try {
    return fromDecimalString(trimmed);
  } catch {
    return fromDecimalString("0");
  }
}

export function TakePaymentButton({
  orderId,
  total,
}: {
  orderId: string;
  total: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [amount, setAmount] = useState<string>(toDecimalString(total));

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const received = moneyInputOrZero(amount);
    if (received < total) {
      toast.error("Amount must be at least the order total");
      return;
    }
    setLoading(true);
    try {
      const result = await markOrderPaid(orderId, method, received);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Payment recorded");
      setOpen(false);
      router.refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to record payment";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }

  const amountReceived = moneyInputOrZero(amount);
  const change = amountReceived > total ? sub(amountReceived, total) : asMoney(0);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="success" size="sm">
          <Wallet className="h-4 w-4" /> Take payment
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="rounded-lg bg-brand-50 p-3 text-sm">
            <div className="flex justify-between">
              <span>Total due</span>
              <span className="font-bold text-brand-700">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
          <div>
            <Label className="text-xs">Method</Label>
            <Select
              value={method}
              onValueChange={(v) => setMethod(v as PaymentMethod)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.filter((m) => m !== "split").map((m) => (
                  <SelectItem key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Amount received</Label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            {method === "cash" && change > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                Change: <strong>{formatCurrency(change)}</strong>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Record payment
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
