import { describe, expect, it } from "vitest";

import { buildTrustedOrderTotals } from "@/server/order-calculations";

const product = {
  id: "507f1f77bcf86cd799439011",
  name: "Chicken Meal",
  price: 120,
  cost: 70,
  stock: 5,
  available: true,
};

const enabledPaymentMethods = {
  cash: true,
  gcash: true,
  card: true,
  split: true,
};

describe("buildTrustedOrderTotals", () => {
  it("uses trusted product price and cost instead of client supplied values", () => {
    const totals = buildTrustedOrderTotals({
      items: [
        {
          productId: product.id,
          quantity: 2,
          discount: 10,
          note: "extra gravy",
        },
      ],
      products: [product],
      orderDiscount: 5,
      taxPercent: 12,
      paymentMethod: "cash",
      splitPayments: [],
      amountReceived: 300,
      enabledPaymentMethods,
    });

    expect(totals.items[0]).toMatchObject({
      name: "Chicken Meal",
      price: 120,
      cost: 70,
      subtotal: 230,
    });
    expect(totals.subtotal).toBe(230);
    expect(totals.tax).toBe(27);
    expect(totals.total).toBe(252);
    expect(totals.paymentStatus).toBe("paid");
    expect(totals.change).toBe(48);
  });

  it("rejects duplicate product lines so stock checks cannot be bypassed", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [
          { productId: product.id, quantity: 3, discount: 0 },
          { productId: product.id, quantity: 3, discount: 0 },
        ],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: 720,
        enabledPaymentMethods,
      }),
    ).toThrow("Duplicate products");
  });

  it("rejects unavailable or understocked products", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 6, discount: 0 }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: 720,
        enabledPaymentMethods,
      }),
    ).toThrow("insufficient stock");
  });

  it("rejects missing products", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: 120,
        enabledPaymentMethods,
      }),
    ).toThrow("Product not found");
  });

  it("rejects item and order discounts that exceed trusted totals", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 121 }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: 120,
        enabledPaymentMethods,
      }),
    ).toThrow("discount exceeds item total");

    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [product],
        orderDiscount: 121,
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: 120,
        enabledPaymentMethods,
      }),
    ).toThrow("Order discount exceeds subtotal");
  });

  it("rejects disabled payment methods", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "card",
        splitPayments: [],
        amountReceived: 120,
        enabledPaymentMethods: { ...enabledPaymentMethods, card: false },
      }),
    ).toThrow("Payment method is disabled");
  });

  it("requires split payments to exactly match the trusted total", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "split",
        splitPayments: [
          { method: "cash", amount: 50 },
          { method: "gcash", amount: 60 },
        ],
        amountReceived: 0,
        enabledPaymentMethods,
      }),
    ).toThrow("Split payment total");
  });

  it("rejects duplicate or disabled split payment methods", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "split",
        splitPayments: [
          { method: "cash", amount: 60 },
          { method: "cash", amount: 60 },
        ],
        amountReceived: 0,
        enabledPaymentMethods,
      }),
    ).toThrow("Split payment methods must be unique");

    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "split",
        splitPayments: [
          { method: "cash", amount: 60 },
          { method: "card", amount: 60 },
        ],
        amountReceived: 0,
        enabledPaymentMethods: { ...enabledPaymentMethods, card: false },
      }),
    ).toThrow("Invalid split payment method");
  });

  it("keeps unpaid orders unpaid when no payment method is selected", () => {
    const totals = buildTrustedOrderTotals({
      items: [{ productId: product.id, quantity: 1, discount: 0 }],
      products: [product],
      orderDiscount: 0,
      taxPercent: 0,
      paymentMethod: undefined,
      splitPayments: [],
      amountReceived: 0,
      enabledPaymentMethods,
    });

    expect(totals.paymentStatus).toBe("unpaid");
    expect(totals.amountReceived).toBe(0);
    expect(totals.change).toBe(0);
  });
});
