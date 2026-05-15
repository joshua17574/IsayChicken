import type { PaymentMethod, PaymentStatus } from "@/lib/constants";

export type OrderItemInput = {
  productId: string;
  quantity: number;
  note?: string;
  discount: number;
};

export type TrustedOrderProduct = {
  id: string;
  name: string;
  price: number;
  cost: number;
  stock: number;
  available: boolean;
};

export type TrustedOrderItem = {
  productId: string;
  name: string;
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

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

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

    const gross = roundMoney(product.price * item.quantity);
    if (item.discount > gross) {
      throw new Error(`${product.name} discount exceeds item total`);
    }

    return {
      productId: product.id,
      name: product.name,
      price: product.price,
      cost: product.cost,
      quantity: item.quantity,
      note: item.note ?? "",
      discount: roundMoney(item.discount),
      subtotal: roundMoney(gross - item.discount),
    };
  });

  const subtotal = roundMoney(
    trustedItems.reduce((sum, item) => sum + item.subtotal, 0),
  );
  if (orderDiscount > subtotal) {
    throw new Error("Order discount exceeds subtotal");
  }

  const discount = roundMoney(orderDiscount);
  const taxable = Math.max(0, subtotal - discount);
  const tax = roundMoney(taxable * (taxPercent / 100));
  const total = roundMoney(taxable + tax);

  if (!paymentMethod) {
    return {
      items: trustedItems,
      subtotal,
      discount,
      tax,
      taxPercent,
      total,
      amountReceived: 0,
      change: 0,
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
    const splitTotal = roundMoney(
      splitPayments.reduce((sum, payment) => sum + payment.amount, 0),
    );
    if (Math.abs(splitTotal - total) > 0.01) {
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
      change: 0,
      paymentStatus: "paid",
      splitPayments: splitPayments.map((payment) => ({
        method: payment.method,
        amount: roundMoney(payment.amount),
      })),
    };
  }

  const received = amountReceived > 0 ? roundMoney(amountReceived) : total;
  const paymentStatus = received >= total ? "paid" : "unpaid";
  return {
    items: trustedItems,
    subtotal,
    discount,
    tax,
    taxPercent,
    total,
    amountReceived: received,
    change: roundMoney(Math.max(0, received - total)),
    paymentStatus,
    splitPayments: [],
  };
}
