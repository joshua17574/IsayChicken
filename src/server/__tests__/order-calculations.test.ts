import { describe, expect, it } from "vitest";

import { fromDecimalString, splitEvenly } from "@/lib/money";
import { buildTrustedOrderTotals } from "@/server/order-calculations";

const product = {
  id: "507f1f77bcf86cd799439011",
  name: "Chicken Meal",
  category: "Meals",
  price: fromDecimalString("120.00"),
  cost: fromDecimalString("70.00"),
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
          discount: fromDecimalString("10.00"),
          note: "extra gravy",
        },
      ],
      products: [product],
      orderDiscount: fromDecimalString("5.00"),
      taxPercent: 12,
      paymentMethod: "cash",
      splitPayments: [],
      amountReceived: fromDecimalString("300.00"),
      enabledPaymentMethods,
    });

    expect(totals.items[0]).toMatchObject({
      name: "Chicken Meal",
      price: 12_000,
      cost: 7_000,
      subtotal: 23_000,
    });
    expect(totals.subtotal).toBe(23_000);
    expect(totals.tax).toBe(2_700);
    expect(totals.total).toBe(25_200);
    expect(totals.paymentStatus).toBe("paid");
    expect(totals.change).toBe(4_800);
  });

  it("computes tax after discounts for multi-item carts using centavos", () => {
    const secondProduct = {
      id: "507f1f77bcf86cd799439012",
      name: "Rice",
      category: "Sides",
      price: fromDecimalString("9.99"),
      cost: fromDecimalString("4.50"),
      stock: 10,
      available: true,
    };

    const totals = buildTrustedOrderTotals({
      items: [
        { productId: product.id, quantity: 1, discount: fromDecimalString("5.00") },
        { productId: secondProduct.id, quantity: 3, discount: fromDecimalString("0") },
      ],
      products: [product, secondProduct],
      orderDiscount: fromDecimalString("1.00"),
      taxPercent: 12.5,
      paymentMethod: "cash",
      splitPayments: [],
      amountReceived: fromDecimalString("200.00"),
      enabledPaymentMethods,
    });

    expect(totals.subtotal).toBe(14_497);
    expect(totals.discount).toBe(100);
    expect(totals.tax).toBe(1_800);
    expect(totals.total).toBe(16_197);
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
        amountReceived: fromDecimalString("720.00"),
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
        amountReceived: fromDecimalString("720.00"),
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
        amountReceived: fromDecimalString("120.00"),
        enabledPaymentMethods,
      }),
    ).toThrow("Product not found");
  });

  it("rejects item and order discounts that exceed trusted totals", () => {
    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: fromDecimalString("121.00") }],
        products: [product],
        orderDiscount: 0,
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: fromDecimalString("120.00"),
        enabledPaymentMethods,
      }),
    ).toThrow("discount exceeds item total");

    expect(() =>
      buildTrustedOrderTotals({
        items: [{ productId: product.id, quantity: 1, discount: 0 }],
        products: [product],
        orderDiscount: fromDecimalString("121.00"),
        taxPercent: 0,
        paymentMethod: "cash",
        splitPayments: [],
        amountReceived: fromDecimalString("120.00"),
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
        amountReceived: fromDecimalString("120.00"),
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
          { method: "cash", amount: fromDecimalString("50.00") },
          { method: "gcash", amount: fromDecimalString("60.00") },
        ],
        amountReceived: 0,
        enabledPaymentMethods,
      }),
    ).toThrow("Split payment total");
  });

  it("accepts split payments that cover every centavo exactly", () => {
    const [cash = fromDecimalString("0"), gcash = fromDecimalString("0")] = splitEvenly(
      fromDecimalString("120.00"),
      2,
    );
    const totals = buildTrustedOrderTotals({
      items: [{ productId: product.id, quantity: 1, discount: 0 }],
      products: [product],
      orderDiscount: 0,
      taxPercent: 0,
      paymentMethod: "split",
      splitPayments: [
        { method: "cash", amount: cash },
        { method: "gcash", amount: gcash },
      ],
      amountReceived: 0,
      enabledPaymentMethods,
    });

    expect(totals.amountReceived).toBe(12_000);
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
          { method: "cash", amount: fromDecimalString("60.00") },
          { method: "cash", amount: fromDecimalString("60.00") },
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
          { method: "cash", amount: fromDecimalString("60.00") },
          { method: "card", amount: fromDecimalString("60.00") },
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
