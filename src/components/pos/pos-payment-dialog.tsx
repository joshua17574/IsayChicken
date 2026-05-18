"use client";

import {
  Banknote,
  CreditCard,
  Receipt as ReceiptIcon,
  Smartphone,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/constants";
import { asMoney, sub, toDecimalString } from "@/lib/money";
import { cn, formatCurrency } from "@/lib/utils";
import type { SerializedSettings } from "@/types";

import { SplitRow } from "./pos-utils";

type SplitTender = {
  method: Exclude<PaymentMethod, "split">;
  amount: string;
};

export function PosPaymentDialog({
  open,
  onOpenChange,
  total,
  paymentMethod,
  onPaymentMethodChange,
  settings,
  amountReceived,
  onAmountReceivedChange,
  received,
  change,
  splitPrimary,
  splitSecondary,
  onSplitPrimaryChange,
  onSplitSecondaryChange,
  splitTotal,
  onSubmit,
  submitting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  total: number;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (m: PaymentMethod) => void;
  settings: SerializedSettings;
  amountReceived: string;
  onAmountReceivedChange: (v: string) => void;
  received: number;
  change: number;
  splitPrimary: SplitTender;
  splitSecondary: SplitTender;
  onSplitPrimaryChange: (v: SplitTender) => void;
  onSplitSecondaryChange: (v: SplitTender) => void;
  splitTotal: number;
  onSubmit: () => void;
  submitting: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Take payment</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="text-xs">Payment method</Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.filter((m) => settings.paymentMethods[m]).map(
                (m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={paymentMethod === m ? "default" : "outline"}
                    onClick={() => onPaymentMethodChange(m)}
                  >
                    {m === "cash" && <Banknote className="h-4 w-4" />}
                    {m === "gcash" && <Smartphone className="h-4 w-4" />}
                    {m === "card" && <CreditCard className="h-4 w-4" />}
                    {m === "split" && <ReceiptIcon className="h-4 w-4" />}
                    {PAYMENT_METHOD_LABELS[m]}
                  </Button>
                ),
              )}
            </div>
          </div>
          <div className="rounded-lg bg-brand-50 p-3 text-sm">
            <div className="flex justify-between">
              <span>Total due</span>
              <span className="font-bold text-brand-700">
                {formatCurrency(total)}
              </span>
            </div>
          </div>
          {paymentMethod === "split" ? (
            <div className="space-y-3">
              <SplitRow
                label="Method 1"
                value={splitPrimary}
                onChange={onSplitPrimaryChange}
              />
              <SplitRow
                label="Method 2"
                value={splitSecondary}
                onChange={onSplitSecondaryChange}
              />
              <div className="rounded-lg bg-muted/40 p-3 text-xs">
                <div className="flex justify-between">
                  <span>Split total</span>
                  <span
                    className={cn(
                      "font-semibold",
                      splitTotal !== total
                        ? "text-rose-600"
                        : "text-brand-700",
                    )}
                  >
                    {formatCurrency(splitTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Remaining</span>
                  <span
                    className={cn(
                      "font-semibold",
                      splitTotal !== total
                        ? "text-rose-600"
                        : "text-muted-foreground",
                    )}
                  >
                    {formatCurrency(
                      splitTotal >= total ? asMoney(0) : sub(total, splitTotal),
                    )}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <Label className="text-xs">
                Amount received {paymentMethod !== "cash" && "(optional)"}
              </Label>
              <Input
                type="number"
                min={0}
                value={amountReceived}
                onChange={(e) => onAmountReceivedChange(e.target.value)}
                placeholder={toDecimalString(total)}
                className="h-11 text-base"
              />
              {paymentMethod === "cash" && received > 0 && (
                <p className="mt-2 text-sm">
                  Change:{" "}
                  <span className="font-semibold">
                    {formatCurrency(change)}
                  </span>
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={submitting} size="lg">
            {submitting ? "Processing..." : "Complete order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
