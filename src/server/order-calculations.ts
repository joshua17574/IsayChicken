import type { PaymentMethod, PaymentStatus } from "@/lib/constants";
import { add, applyPercent, asMoney, mul, sub } from "@/lib/money";

export type OrderItemInput = {
  productId: string;
  quantity: number;
  note?: string;
  discount: number;
};

export type TrustedOrderProduct = {
  id: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  available: boolean;
};

export type TrustedOrderItem = {
  productId: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  quantity: number;
  note: string;
  discount: number;
  subtotal: number;
};

export type SplitPaymentInput = {
  method: PaymentMethod;
  amount: number;
};

export type TrustedOrderTotals = {
  items: TrustedOrderItem[];
  subtotal: number;
  discount: number;
  tax: number;
  taxPercent: number;
  total: number;
  amountReceived: number;
  change: number;
  paymentStatus: PaymentStatus;
  splitPayments: SplitPaymentInput[];
};

type PaymentMethodSettings = Record<PaymentMethod, boolean>;

export function buildTrustedOrderTotals({
  items,
  products,
  orderDiscount,
  taxPercent,
  paymentMethod,
  splitPayments,
  amountReceived,
  enabledPaymentMethods,
}: {
  items: OrderItemInput[];
  products: TrustedOrderProduct[];
  orderDiscount: number;
  taxPercent: number;
  paymentMethod?: PaymentMethod;
  splitPayments: SplitPaymentInput[];
  amountReceived: number;
  enabledPaymentMethods: PaymentMethodSettings;
}): TrustedOrderTotals {
  const productsById = new Map(products.map((p) => [p.id, p]));
  const seenIds = new Set<string>();

  const trustedItems = items.map((item) => {
    if (seenIds.has(item.productId)) {
      throw new Error("Duplicate products in one order are not allowed");
    }
    seenIds.add(item.productId);

    const product = productsById.get(item.productId);
    if (!product) throw new Error("Product not found");
    if (!product.available) throw new Error(`${product.name} is unavailable`);
    if (product.stock < item.quantity) {
      throw new Error(`${product.name} has insufficient stock`);
    }

    const gross = mul(product.price, item.quantity);
    const itemDiscount = asMoney(item.discount);
    if (itemDiscount > gross) {
      throw new Error(`${product.name} discount exceeds item total`);
    }

    return {
      productId: product.id,
      name: product.name,
      category: product.category ?? "",
      price: asMoney(product.price),
      cost: asMoney(product.cost),
      quantity: item.quantity,
      note: item.note ?? "",
      discount: itemDiscount,
      subtotal: sub(gross, itemDiscount),
    };
  });

  const subtotal = add(...trustedItems.map((item) => item.subtotal));
  const discount = asMoney(orderDiscount);
  if (discount > subtotal) {
    throw new Error("Order discount exceeds subtotal");
  }

  const taxable = sub(subtotal, discount);
  const tax = applyPercent(taxable, taxPercent);
  const total = add(taxable, tax);

  if (!paymentMethod) {
    return {
      items: trustedItems,
      subtotal,
      discount,
      tax,
      taxPercent,
      total,
      amountReceived: asMoney(0),
      change: asMoney(0),
      paymentStatus: "unpaid",
      splitPayments: [],
    };
  }

  if (!enabledPaymentMethods[paymentMethod]) {
    throw new Error("Payment method is disabled");
  }

  if (paymentMethod === "split") {
    if (splitPayments.length < 2) {
      throw new Error("Split payment requires at least two payments");
    }
    const methods = new Set<PaymentMethod>();
    for (const payment of splitPayments) {
      if (payment.method === "split" || !enabledPaymentMethods[payment.method]) {
        throw new Error("Invalid split payment method");
      }
      if (methods.has(payment.method)) {
        throw new Error("Split payment methods must be unique");
      }
      methods.add(payment.method);
    }
    const splitTotal = add(...splitPayments.map((payment) => payment.amount));
    if (splitTotal !== total) {
      throw new Error("Split payment total must equal order total");
    }
    return {
      items: trustedItems,
      subtotal,
      discount,
      tax,
      taxPercent,
      total,
      amountReceived: splitTotal,
      change: asMoney(0),
      paymentStatus: "paid",
      splitPayments: splitPayments.map((payment) => ({
        method: payment.method,
        amount: asMoney(payment.amount),
      })),
    };
  }

  const received = amountReceived > 0 ? asMoney(amountReceived) : total;
  const paymentStatus = received >= total ? "paid" : "unpaid";
  return {
    items: trustedItems,
    subtotal,
    discount,
    tax,
    taxPercent,
    total,
    amountReceived: received,
    change: received >= total ? sub(received, total) : asMoney(0),
    paymentStatus,
    splitPayments: [],
  };
}
