"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/constants";
import { asMoney, fromDecimalString } from "@/lib/money";

export function moneyInputOrZero(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return asMoney(0);
  try {
    return fromDecimalString(trimmed);
  } catch {
    return asMoney(0);
  }
}

export function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

export function SplitRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: { method: Exclude<PaymentMethod, "split">; amount: string };
  onChange: (v: {
    method: Exclude<PaymentMethod, "split">;
    amount: string;
  }) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr,1fr] gap-2">
      <div>
        <Label className="text-xs">{label}</Label>
        <Select
          value={value.method}
          onValueChange={(v) =>
            onChange({
              ...value,
              method: v as Exclude<PaymentMethod, "split">,
            })
          }
        >
          <SelectTrigger className="h-10">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(
              ["cash", "gcash", "card"] as const satisfies readonly Exclude<
                PaymentMethod,
                "split"
              >[]
            ).map((m) => (
              <SelectItem key={m} value={m}>
                {PAYMENT_METHOD_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs">Amount</Label>
        <Input
          type="number"
          min={0}
          step="0.01"
          value={value.amount}
          onChange={(e) => onChange({ ...value, amount: e.target.value })}
          className="h-10"
        />
      </div>
    </div>
  );
}
