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
});
