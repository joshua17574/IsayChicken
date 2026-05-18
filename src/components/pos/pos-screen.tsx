"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Minus,
  Plus,
  Receipt as ReceiptIcon,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ORDER_TYPES,
  ORDER_TYPE_LABELS,
  type OrderType,
  type PaymentMethod,
} from "@/lib/constants";
import {
  add,
  applyPercent,
  asMoney,
  mul,
  sub,
  toDecimalString,
} from "@/lib/money";
import { cn, formatCurrency } from "@/lib/utils";
import { createOrder } from "@/server/orders";
import type {
  SerializedCustomer,
  SerializedOrder,
  SerializedProduct,
  SerializedSettings,
} from "@/types";

import { PosPaymentDialog } from "./pos-payment-dialog";
import { PosProductCard } from "./pos-product-card";
import { PosReceiptDialog } from "./pos-receipt-dialog";
import { SummaryRow, moneyInputOrZero } from "./pos-utils";

type CartItem = {
  productId: string;
  name: string;
  price: number;
  cost: number;
  quantity: number;
  note: string;
  discount: number;
};

export function PosScreen({
  products,
  customers,
  settings,
}: {
  products: SerializedProduct[];
  customers: SerializedCustomer[];
  settings: SerializedSettings;
}) {
  const router = useRouter();
  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    products.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [products]);

  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<OrderType>("dine-in");
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [discount, setDiscount] = useState(0);
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("cash");
  const [amountReceived, setAmountReceived] = useState<string>("");
  const [splitPrimary, setSplitPrimary] = useState<{
    method: Exclude<PaymentMethod, "split">;
    amount: string;
  }>({ method: "cash", amount: "" });
  const [splitSecondary, setSplitSecondary] = useState<{
    method: Exclude<PaymentMethod, "split">;
    amount: string;
  }>({ method: "gcash", amount: "" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<SerializedOrder | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const filteredProducts = useMemo(() => {
    let arr = products.filter((p) => p.available);
    if (activeCategory !== "All") {
      arr = arr.filter((p) => p.category === activeCategory);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      arr = arr.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q),
      );
    }
    return arr;
  }, [products, activeCategory, search]);

  const lineSubtotal = (item: CartItem) => {
    const gross = mul(item.price, item.quantity);
    return item.discount >= gross ? asMoney(0) : sub(gross, item.discount);
  };
  const subtotal = add(...cart.map(lineSubtotal));
  const taxable = discount >= subtotal ? asMoney(0) : sub(subtotal, discount);
  const tax = applyPercent(taxable, settings.taxPercent);
  const total = add(taxable, tax);
  const splitAmount1 = moneyInputOrZero(splitPrimary.amount);
  const splitAmount2 = moneyInputOrZero(splitSecondary.amount);
  const splitTotal = add(splitAmount1, splitAmount2);
  const received =
    paymentMethod === "split" ? splitTotal : moneyInputOrZero(amountReceived);
  const change = received >= total ? sub(received, total) : asMoney(0);
  const cartQuantityByProduct = useMemo(() => {
    const quantities = new Map<string, number>();
    for (const item of cart) quantities.set(item.productId, item.quantity);
    return quantities;
  }, [cart]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && cart.length > 0) {
        event.preventDefault();
        setConfirmOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [cart.length]);

  function addToCart(product: SerializedProduct) {
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          toast.error(`${product.name} only has ${product.stock} in stock`);
          return prev;
        }
        return prev.map((c) =>
          c.productId === product.id
            ? { ...c, quantity: c.quantity + 1 }
            : c,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          cost: product.cost,
          quantity: 1,
          note: "",
          discount: 0,
        },
      ];
    });
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) =>
          c.productId === id
            ? { ...c, quantity: Math.max(1, c.quantity + delta) }
            : c,
        )
        .filter((c) => c.quantity > 0),
    );
  }

  function setItemNote(id: string, note: string) {
    setCart((prev) =>
      prev.map((c) => (c.productId === id ? { ...c, note } : c)),
    );
  }

  function setItemDiscount(id: string, value: string) {
    const itemDiscount = moneyInputOrZero(value);
    setCart((prev) =>
      prev.map((c) =>
        c.productId === id ? { ...c, discount: itemDiscount } : c,
      ),
    );
  }

  function removeItem(id: string) {
    setCart((prev) => prev.filter((c) => c.productId !== id));
  }

  function clearCart() {
    setCart([]);
    setDiscount(0);
    setNotes("");
    setCustomerName("");
    setCustomerId(null);
    setTableNumber("");
    setAmountReceived("");
    setSplitPrimary({ method: "cash", amount: "" });
    setSplitSecondary({ method: "gcash", amount: "" });
  }

  async function submitOrder() {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    if (paymentMethod === "cash" && received < total) {
      toast.error("Cash received is less than total");
      return;
    }
    if (paymentMethod === "split") {
      if (splitPrimary.method === splitSecondary.method) {
        toast.error("Split methods must be different");
        return;
      }
      if (splitAmount1 <= 0 || splitAmount2 <= 0) {
        toast.error("Both split amounts must be greater than zero");
        return;
      }
      if (splitTotal !== total) {
        toast.error(`Split total must equal ${formatCurrency(total)}`);
        return;
      }
    }
    setSubmitting(true);
    const clientOrderId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : undefined;
    try {
      const result = await createOrder({
        items: cart.map((c) => ({
          productId: c.productId,
          name: c.name,
          price: c.price,
          cost: c.cost,
          quantity: c.quantity,
          note: c.note,
          discount: c.discount,
        })),
        customerName,
        customerId,
        tableNumber,
        orderType,
        paymentMethod,
        splitPayments:
          paymentMethod === "split"
            ? [
                { method: splitPrimary.method, amount: splitAmount1 },
                { method: splitSecondary.method, amount: splitAmount2 },
              ]
            : [],
        amountReceived: received > 0 ? received : total,
        notes,
        discount,
        taxPercent: settings.taxPercent,
        clientOrderId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const order = result.data;
      setLastOrder(order);
      setConfirmOpen(false);
      setReceiptOpen(true);
      clearCart();
      router.refresh();
      toast.success(`Order ${order.orderNumber} placed`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create order";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4 lg:h-[calc(100vh-7rem)] lg:grid-cols-[1fr,440px]">
      {/* LEFT: products */}
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name or category…"
              className="h-11 pl-9 text-base"
            />
          </div>
        </div>
        <div className="scrollbar-thin -mx-1 flex flex-nowrap gap-1.5 overflow-x-auto px-1 pb-1">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActiveCategory(c)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all",
                activeCategory === c
                  ? "border-transparent bg-brand-600 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-brand-200 hover:text-brand-700",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <ScrollArea className="flex-1 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          {filteredProducts.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              No products match your filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {filteredProducts.map((p) => (
                <PosProductCard
                  key={p.id}
                  product={p}
                  quantityInCart={cartQuantityByProduct.get(p.id) ?? 0}
                  onAdd={addToCart}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* RIGHT: cart */}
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
                  {cart.reduce((s, c) => s + c.quantity, 0)} item
                  {cart.reduce((s, c) => s + c.quantity, 0) === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            {cart.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={clearCart}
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
                onClick={() => setOrderType(t)}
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
                  onChange={(e) => setTableNumber(e.target.value)}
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
                      setCustomerId(null);
                      setCustomerName("");
                    } else {
                      const c = customers.find((x) => x.id === v);
                      setCustomerId(v);
                      setCustomerName(c?.name ?? "");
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
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in / name"
                />
              )}
            </div>
          </div>
        </CardContent>
        <div className="flex-1 overflow-hidden border-t">
          <ScrollArea className="h-full">
            {cart.length === 0 ? (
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
                {cart.map((it) => (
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
                          onClick={() => changeQty(it.productId, -1)}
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
                          onClick={() => changeQty(it.productId, 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          aria-label={`Remove ${it.name} from cart`}
                          onClick={() => removeItem(it.productId)}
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
                          setItemNote(it.productId, e.target.value)
                        }
                        className="h-8 text-xs"
                      />
                      <Input
                        type="number"
                        min={0}
                        value={it.discount ? toDecimalString(it.discount) : ""}
                        onChange={(e) =>
                          setItemDiscount(it.productId, e.target.value)
                        }
                        placeholder="Item discount"
                        className="h-8 text-xs"
                      />
                    </div>
                    <div className="flex justify-end text-sm font-semibold">
                      {formatCurrency(lineSubtotal(it))}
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
                value={discount ? toDecimalString(discount) : ""}
                onChange={(e) => setDiscount(moneyInputOrZero(e.target.value))}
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
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Order notes (optional)"
            className="min-h-[60px] text-sm"
          />
          <div className="space-y-1 rounded-lg bg-white p-3 text-sm">
            <SummaryRow label="Subtotal" value={formatCurrency(subtotal)} />
            {discount > 0 && (
              <SummaryRow
                label="Discount"
                value={`-${formatCurrency(discount)}`}
              />
            )}
            <SummaryRow
              label={`Tax (${settings.taxPercent}%)`}
              value={formatCurrency(tax)}
            />
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>Total</span>
              <span className="text-brand-700">{formatCurrency(total)}</span>
            </div>
          </div>
          <Button
            size="xl"
            variant="success"
            className="w-full text-base font-bold shadow-md shadow-brand-500/20"
            disabled={cart.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            <ReceiptIcon className="h-5 w-5" /> Charge {formatCurrency(total)}
            <span className="sr-only">Press Control Enter to charge the current order</span>
          </Button>
        </div>
      </Card>

      <PosPaymentDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        total={total}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        settings={settings}
        amountReceived={amountReceived}
        onAmountReceivedChange={setAmountReceived}
        received={received}
        change={change}
        splitPrimary={splitPrimary}
        splitSecondary={splitSecondary}
        onSplitPrimaryChange={setSplitPrimary}
        onSplitSecondaryChange={setSplitSecondary}
        splitTotal={splitTotal}
        onSubmit={submitOrder}
        submitting={submitting}
      />

      <PosReceiptDialog
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        order={lastOrder}
        settings={settings}
      />
    </div>
  );
}
