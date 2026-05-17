"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  CreditCard,
  Minus,
  Plus,
  Printer,
  Receipt as ReceiptIcon,
  Search,
  ShoppingCart,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Receipt } from "@/components/receipt";
import {
  ORDER_TYPES,
  PAYMENT_METHODS,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  type OrderType,
  type PaymentMethod,
} from "@/lib/constants";
import { printThermalReceipt } from "@/lib/thermal-printer";
import {
  add,
  applyPercent,
  asMoney,
  fromDecimalString,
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
  // Stable idempotency key for the current cart. Generated lazily on the
  // first submit attempt and held until the order succeeds or the cart is
  // cleared, so a rage-clicked "Place Order" only ever creates one order.
  const clientOrderIdRef = useRef<string | null>(null);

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

  async function handleThermalPrint() {
    if (!lastOrder) return;
    try {
      await printThermalReceipt(lastOrder, settings);
      toast.success("Receipt sent to thermal printer");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Thermal print failed");
    }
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
    if (!clientOrderIdRef.current) {
      clientOrderIdRef.current = crypto.randomUUID();
    }
    try {
      const order = await createOrder({
        clientOrderId: clientOrderIdRef.current,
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
      });
      setLastOrder(order);
      setConfirmOpen(false);
      setReceiptOpen(true);
      clearCart();
      clientOrderIdRef.current = null;
      router.refresh();
      toast.success(`Order ${order.orderNumber} placed`);
    } catch (err) {
      console.error(err);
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
              {filteredProducts.map((p) => {
                const low = p.stock > 0 && p.stock <= p.lowStockAlert;
                const oos = p.stock <= 0;
                const qtyInCart = cartQuantityByProduct.get(p.id) ?? 0;
                const remainingStock = Math.max(0, p.stock - qtyInCart);
                const ceiling = Math.max(p.lowStockAlert * 4, p.stock, 1);
                const stockPct = Math.min(100, (remainingStock / ceiling) * 100);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToCart(p)}
                    disabled={oos || remainingStock === 0}
                    aria-label={`Add ${p.name} to cart, ${formatCurrency(
                      p.price,
                    )}`}
                    className={cn(
                      "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg active:translate-y-0 active:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
                      oos && "cursor-not-allowed opacity-60 hover:translate-y-0",
                    )}
                  >
                    {qtyInCart && qtyInCart > 0 ? (
                      <span className="animate-pop-in absolute right-2 top-2 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white shadow-md shadow-brand-600/30 ring-2 ring-white">
                        ×{qtyInCart}
                      </span>
                    ) : null}
                    <div className="relative mb-2 flex h-24 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-50 to-brand-100/60">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <span className="text-4xl transition-transform duration-300 group-hover:scale-110">
                          🍗
                        </span>
                      )}
                      {oos && (
                        <Badge
                          variant="destructive"
                          className="absolute left-1.5 top-1.5 text-[10px] uppercase tracking-wider"
                        >
                          Sold out
                        </Badge>
                      )}
                      {!oos && low && (
                        <Badge
                          variant="warning"
                          className="absolute left-1.5 top-1.5 text-[10px] uppercase tracking-wider"
                        >
                          Low
                        </Badge>
                      )}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 flex h-7 translate-y-full items-center justify-center bg-gradient-to-t from-brand-600/95 to-brand-600/0 text-[11px] font-semibold text-white transition-transform duration-300 group-hover:translate-y-0"
                      >
                        + Add to cart
                      </span>
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold text-slate-900">
                      {p.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {p.category}
                    </p>
                    <div className="mt-2 flex items-end justify-between">
                      <span className="text-base font-bold text-brand-700">
                        {formatCurrency(p.price)}
                      </span>
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={cn(
                            "text-[10px] font-medium",
                            oos
                              ? "text-rose-600"
                              : low
                              ? "text-amber-600"
                              : "text-muted-foreground",
                          )}
                        >
                          {remainingStock} left
                        </span>
                        <span
                          aria-hidden
                          className="block h-1 w-12 overflow-hidden rounded-full bg-slate-100"
                        >
                          <span
                            className={cn(
                              "block h-full rounded-full transition-all",
                              oos
                                ? "bg-rose-400"
                                : low
                                ? "bg-amber-500"
                                : "bg-brand-500",
                            )}
                            style={{ width: `${stockPct}%` }}
                          />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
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

      {/* Payment confirmation dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Take payment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Payment method</Label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.filter(
                  (m) => settings.paymentMethods[m],
                ).map((m) => (
                  <Button
                    key={m}
                    type="button"
                    variant={paymentMethod === m ? "default" : "outline"}
                    onClick={() => setPaymentMethod(m)}
                  >
                    {m === "cash" && <Banknote className="h-4 w-4" />}
                    {m === "gcash" && <Smartphone className="h-4 w-4" />}
                    {m === "card" && <CreditCard className="h-4 w-4" />}
                    {m === "split" && <ReceiptIcon className="h-4 w-4" />}
                    {PAYMENT_METHOD_LABELS[m]}
                  </Button>
                ))}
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
                  onChange={setSplitPrimary}
                />
                <SplitRow
                  label="Method 2"
                  value={splitSecondary}
                  onChange={setSplitSecondary}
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
                      {formatCurrency(splitTotal >= total ? asMoney(0) : sub(total, splitTotal))}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <Label className="text-xs">
                  Amount received{" "}
                  {paymentMethod !== "cash" && "(optional)"}
                </Label>
                <Input
                  type="number"
                  min={0}
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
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
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitOrder} disabled={submitting} size="lg">
              {submitting ? "Processing..." : "Complete order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt preview dialog */}
      <Dialog open={receiptOpen} onOpenChange={setReceiptOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Order receipt</DialogTitle>
          </DialogHeader>
          {lastOrder && <Receipt order={lastOrder} settings={settings} />}
          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setReceiptOpen(false)}>
              Close
            </Button>
            <Button variant="outline" onClick={handleThermalPrint}>
              <Printer className="h-4 w-4" /> Thermal
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function moneyInputOrZero(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return asMoney(0);
  try {
    return fromDecimalString(trimmed);
  } catch {
    return asMoney(0);
  }
}

function SummaryRow({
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

function SplitRow({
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
