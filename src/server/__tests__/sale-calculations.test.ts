import { describe, expect, it } from "vitest";

import { fromDecimalString } from "@/lib/money";
import { buildTrustedSaleTotals } from "@/server/sale-calculations";

const chickenPack = {
  id: "64f000000000000000000001",
  name: "Chicken Pack",
  category: "Bodega",
  price: fromDecimalString("120.00"),
  cost: fromDecimalString("80.00"),
  stock: 10,
  available: true,
};

const groceryItem = {
  id: "64f000000000000000000002",
  name: "Grocery Item",
  category: "Grocery",
  price: fromDecimalString("35.50"),
  cost: fromDecimalString("25.00"),
  stock: 3,
  available: true,
};

const products = [chickenPack, groceryItem];

describe("buildTrustedSaleTotals", () => {
  it("uses trusted product prices instead of client supplied values", () => {
    const totals = buildTrustedSaleTotals({
      items: [
        {
          productId: chickenPack.id,
          productName: "Tampered name",
          category: "Tampered category",
          quantity: 2,
          price: 1,
          lineTotal: 2,
          remarks: "ok",
        },
      ],
      products,
      discount: fromDecimalString("10.00"),
    });

    expect(totals.items).toEqual([
      {
        productId: chickenPack.id,
        productName: "Chicken Pack",
        category: "Bodega",
        quantity: 2,
        price: 12_000,
        cost: 8_000,
        lineTotal: 24_000,
        lineCost: 16_000,
        remarks: "ok",
      },
    ]);
    expect(totals.subtotal).toBe(24_000);
    expect(totals.discount).toBe(1_000);
    expect(totals.total).toBe(23_000);
  });

  it("keeps multi-item totals in centavos", () => {
    const totals = buildTrustedSaleTotals({
      items: [
        {
          productId: chickenPack.id,
          productName: chickenPack.name,
          category: chickenPack.category,
          quantity: 1,
          price: chickenPack.price,
          lineTotal: chickenPack.price,
        },
        {
          productId: groceryItem.id,
          productName: groceryItem.name,
          category: groceryItem.category,
          quantity: 3,
          price: groceryItem.price,
          lineTotal: fromDecimalString("106.50"),
        },
      ],
      products,
      discount: fromDecimalString("6.50"),
    });

    expect(totals.subtotal).toBe(22_650);
    expect(totals.total).toBe(22_000);
  });

  it("rejects unavailable or insufficient-stock products", () => {
    expect(() =>
      buildTrustedSaleTotals({
        items: [
          {
            productId: groceryItem.id,
            productName: groceryItem.name,
            category: groceryItem.category,
            quantity: 4,
            price: groceryItem.price,
            lineTotal: fromDecimalString("142.00"),
          },
        ],
        products,
        discount: 0,
      }),
    ).toThrow("Grocery Item has insufficient stock");
  });

  it("rejects discounts greater than the trusted subtotal", () => {
    expect(() =>
      buildTrustedSaleTotals({
        items: [
          {
            productId: groceryItem.id,
            productName: groceryItem.name,
            category: groceryItem.category,
            quantity: 1,
            price: groceryItem.price,
            lineTotal: fromDecimalString("35.50"),
          },
        ],
        products,
        discount: fromDecimalString("40.00"),
      }),
    ).toThrow("Sale discount exceeds subtotal");
  });
});
