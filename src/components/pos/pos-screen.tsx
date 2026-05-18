"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { type OrderType, type PaymentMethod } from "@/lib/constants";
import { add, asMoney, sub } from "@/lib/money";
import { formatCurrency } from "@/lib/utils";
import { createOrder } from "@/server/orders";
import type {
  SerializedCustomer,
  SerializedOrder,
  SerializedProduct,
  SerializedSettings,
} from "@/types";

import { PosCartPanel } from "./pos-cart-panel";
import { PosPaymentDialog } from "./pos-payment-dialog";
import { PosProductsPanel } from "./pos-products-panel";
import { PosReceiptDialog } from "./pos-receipt-dialog";
import { moneyInputOrZero } from "./pos-utils";
import { usePosCart } from "./use-pos-cart";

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
  const cart = usePosCart(settings.taxPercent);

  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [orderType, setOrderType] = useState<OrderType>("dine-in");
  const [tableNumber, setTableNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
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

  const splitAmount1 = moneyInputOrZero(splitPrimary.amount);
  const splitAmount2 = moneyInputOrZero(splitSecondary.amount);
  const splitTotal = add(splitAmount1, splitAmount2);
  const received =
    paymentMethod === "split"
      ? splitTotal
      : moneyInputOrZero(amountReceived);
  const change =
    received >= cart.total ? sub(received, cart.total) : asMoney(0);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA";
      if (event.key === "/" && !isTyping) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === "Enter" &&
        cart.items.length > 0
      ) {
        event.preventDefault();
        setConfirmOpen(true);
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [cart.items.length]);

  function clearAll() {
    cart.reset();
    setNotes("");
    setCustomerName("");
    setCustomerId(null);
    setTableNumber("");
    setAmountReceived("");
    setSplitPrimary({ method: "cash", amount: "" });
    setSplitSecondary({ method: "gcash", amount: "" });
  }

  async function submitOrder() {
    if (cart.items.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    if (paymentMethod === "cash" && received < cart.total) {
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
      if (splitTotal !== cart.total) {
        toast.error(`Split total must equal ${formatCurrency(cart.total)}`);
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
        items: cart.items.map((c) => ({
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
        amountReceived: received > 0 ? received : cart.total,
        notes,
        discount: cart.discount,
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
      clearAll();
      router.refresh();
      toast.success(`Order ${order.orderNumber} placed`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create order";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4 lg:h-[calc(100vh-7rem)] lg:grid-cols-[1fr,440px]">
      <PosProductsPanel
        ref={searchRef}
        products={products}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
        search={search}
        onSearchChange={setSearch}
        quantityByProduct={cart.quantityByProduct}
        onAdd={cart.addProduct}
      />

      <PosCartPanel
        cart={cart}
        customers={customers}
        settings={settings}
        orderType={orderType}
        onOrderTypeChange={setOrderType}
        tableNumber={tableNumber}
        onTableNumberChange={setTableNumber}
        customerId={customerId}
        customerName={customerName}
        onCustomerChange={({ id, name }) => {
          setCustomerId(id);
          setCustomerName(name);
        }}
        notes={notes}
        onNotesChange={setNotes}
        onClear={clearAll}
        onCharge={() => setConfirmOpen(true)}
      />

      <PosPaymentDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        total={cart.total}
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
