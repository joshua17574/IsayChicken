import { describe, expect, it } from "vitest";

import { buildTrustedSaleTotals } from "@/server/sale-calculations";

const chickenPack = {
  id: "64f000000000000000000001",
  name: "Chicken Pack",
  category: "Bodega",
  price: 120,
  stock: 10,
  available: true,
};

const groceryItem = {
  id: "64f000000000000000000002",
  name: "Grocery Item",
  category: "Grocery",
  price: 35.5,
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
      discount: 10,
    });

    expect(totals.items).toEqual([
      {
        productId: chickenPack.id,
        productName: "Chicken Pack",
        category: "Bodega",
        quantity: 2,
        price: 120,
        lineTotal: 240,
        remarks: "ok",
      },
    ]);
    expect(totals.subtotal).toBe(240);
    expect(totals.discount).toBe(10);
    expect(totals.total).toBe(230);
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
            lineTotal: 142,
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
            lineTotal: 35.5,
          },
        ],
        products,
        discount: 40,
      }),
    ).toThrow("Sale discount exceeds subtotal");
  });
});
