"use client";

import {
  Minus,
  Plus,
  Receipt as ReceiptIcon,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ORDER_TYPES,
  ORDER_TYPE_LABELS,
  type OrderType,
} from "@/lib/constants";
import { toDecimalString } from "@/lib/money";
import { formatCurrency } from "@/lib/utils";
import type { SerializedCustomer, SerializedSettings } from "@/types";

import { SummaryRow, moneyInputOrZero } from "./pos-utils";
import type { PosCart } from "./use-pos-cart";

export function PosCartPanel({
  cart,
  customers,
  settings,
  orderType,
  onOrderTypeChange,
  tableNumber,
  onTableNumberChange,
  customerId,
  customerName,
  onCustomerChange,
  notes,
  onNotesChange,
  onClear,
  onCharge,
}: {
  cart: PosCart;
  customers: SerializedCustomer[];
  settings: SerializedSettings;
  orderType: OrderType;
  onOrderTypeChange: (next: OrderType) => void;
  tableNumber: string;
  onTableNumberChange: (next: string) => void;
  customerId: string | null;
  customerName: string;
  onCustomerChange: (next: { id: string | null; name: string }) => void;
  notes: string;
  onNotesChange: (next: string) => void;
  onClear: () => void;
  onCharge: () => void;
}) {
  const totalQuantity = cart.items.reduce((s, c) => s + c.quantity, 0);

  return (
    <Card className="flex flex-col overflow-hidden border-slate-200 shadow-md lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)]">
      <CardContent className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <ShoppingCart className="h-4 w-4" />
            </span>
            <div>
              <p className="text-base font-bold text-slate-900">
                Current order
              </p>
              <p className="text-[11px] text-muted-foreground">
                {totalQuantity} item{totalQuantity === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          {cart.items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onClear}
              className="text-destructive hover:text-destructive"
            >
              <X className="h-4 w-4" /> Clear
            </Button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {ORDER_TYPES.map((t) => (
            <Button
              key={t}
              type="button"
              variant={orderType === t ? "default" : "outline"}
              size="sm"
              onClick={() => onOrderTypeChange(t)}
            >
              {ORDER_TYPE_LABELS[t]}
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {orderType === "dine-in" && (
            <div>
              <Label className="text-xs">Table #</Label>
              <Input
                value={tableNumber}
                onChange={(e) => onTableNumberChange(e.target.value)}
                placeholder="e.g. 4"
              />
            </div>
          )}
          <div className={orderType === "dine-in" ? "" : "col-span-2"}>
            <Label className="text-xs">Customer</Label>
            {customers.length > 0 ? (
              <Select
                value={customerId ?? "walkin"}
                onValueChange={(v) => {
                  if (v === "walkin") {
                    onCustomerChange({ id: null, name: "" });
                  } else {
                    const c = customers.find((x) => x.id === v);
                    onCustomerChange({ id: v, name: c?.name ?? "" });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Walk-in" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="walkin">Walk-in</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                      {c.phone ? ` · ${c.phone}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                value={customerName}
                onChange={(e) =>
                  onCustomerChange({ id: null, name: e.target.value })
                }
                placeholder="Walk-in / name"
              />
            )}
          </div>
        </div>
      </CardContent>
      <div className="flex-1 overflow-hidden border-t">
        <ScrollArea className="h-full">
          {cart.items.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                <ShoppingCart className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-slate-900">
                  Cart is empty
                </p>
                <p className="text-xs text-muted-foreground">
                  Tap any product on the left to add it to the order.
                </p>
              </div>
            </div>
          ) : (
            <ul className="divide-y">
              {cart.items.map((it) => (
                <li key={it.productId} className="space-y-1 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold">{it.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(it.price)} each
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Decrease ${it.name} quantity`}
                        onClick={() => cart.changeQty(it.productId, -1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center text-sm font-semibold">
                        {it.quantity}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        aria-label={`Increase ${it.name} quantity`}
                        onClick={() => cart.changeQty(it.productId, 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        aria-label={`Remove ${it.name} from cart`}
                        onClick={() => cart.removeItem(it.productId)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Note (extra rice, no spicy...)"
                      value={it.note}
                      onChange={(e) =>
                        cart.setItemNote(it.productId, e.target.value)
                      }
                      className="h-8 text-xs"
                    />
                    <Input
                      type="number"
                      min={0}
                      value={it.discount ? toDecimalString(it.discount) : ""}
                      onChange={(e) =>
                        cart.setItemDiscount(it.productId, e.target.value)
                      }
                      placeholder="Item discount"
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex justify-end text-sm font-semibold">
                    {formatCurrency(cart.lineSubtotal(it))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </div>
      <div className="space-y-2 border-t bg-slate-50/80 p-4">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Order discount</Label>
            <Input
              type="number"
              min={0}
              value={cart.discount ? toDecimalString(cart.discount) : ""}
              onChange={(e) =>
                cart.setDiscount(moneyInputOrZero(e.target.value))
              }
              placeholder="0"
              className="h-9"
            />
          </div>
          <div>
            <Label className="text-xs">Tax %</Label>
            <Input value={settings.taxPercent} disabled className="h-9" />
          </div>
        </div>
        <Textarea
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="Order notes (optional)"
          className="min-h-[60px] text-sm"
        />
        <div className="space-y-1 rounded-lg bg-white p-3 text-sm">
          <SummaryRow label="Subtotal" value={formatCurrency(cart.subtotal)} />
          {cart.discount > 0 && (
            <SummaryRow
              label="Discount"
              value={`-${formatCurrency(cart.discount)}`}
            />
          )}
          <SummaryRow
            label={`Tax (${settings.taxPercent}%)`}
            value={formatCurrency(cart.tax)}
          />
          <div className="flex justify-between border-t pt-2 text-base font-bold">
            <span>Total</span>
            <span className="text-brand-700">
              {formatCurrency(cart.total)}
            </span>
          </div>
        </div>
        <Button
          size="xl"
          variant="success"
          className="w-full text-base font-bold shadow-md shadow-brand-500/20"
          disabled={cart.items.length === 0}
          onClick={onCharge}
        >
          <ReceiptIcon className="h-5 w-5" /> Charge{" "}
          {formatCurrency(cart.total)}
          <span className="sr-only">
            Press Control Enter to charge the current order
          </span>
        </Button>
      </div>
    </Card>
  );
}
