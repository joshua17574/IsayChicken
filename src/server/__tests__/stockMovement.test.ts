/**
 * Integration tests for `src/server/stockMovement.ts`.
 *
 * The stock-movement listings power /inventory and /inventory/bodega.
 * Each row aggregates InventoryLog activity for a product. These tests
 * verify that the search and date-range filters actually restrict the
 * rows returned (not just the per-row aggregations).
 */
import { describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import {
  listBodegaStockMovements,
  listGroceryStockMovements,
} from "@/server/stockMovement";

setupMongoMemory();

async function seedProduct(overrides: Partial<{
  name: string;
  category: string;
  productType: "finished" | "raw" | "supply";
  stock: number;
}> = {}) {
  return Product.create({
    name: overrides.name ?? "Wing",
    category: overrides.category ?? "Bodega",
    productType: overrides.productType ?? "finished",
    price: 100,
    cost: 50,
    stock: overrides.stock ?? 10,
    lowStockAlert: 0,
    available: true,
    branchId: "main",
  });
}

async function seedLog(productId: string, when: Date, qty: number, action: "stock-in" | "sale") {
  return InventoryLog.create({
    productId,
    productName: "log",
    action,
    quantity: qty,
    previousStock: 0,
    newStock: qty,
    branchId: "main",
    createdAt: when,
    updatedAt: when,
  });
}

describe("listGroceryStockMovements", () => {
  it("aggregates in/out quantities across all-time when no date filter is given", async () => {
    const product = await seedProduct({ name: "C10", productType: "finished" });
    await seedLog(String(product._id), new Date("2026-05-10T05:00:00Z"), 5, "stock-in");
    await seedLog(String(product._id), new Date("2026-05-15T05:00:00Z"), 2, "sale");

    const rows = await listGroceryStockMovements({});

    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(row).toBeDefined();
    expect(row?.productName).toBe("C10");
    expect(row?.inPcs).toBe(5);
    expect(row?.outQty).toBe(2);
  });

  it("restricts the result set to products with movement in the date range", async () => {
    const inRange = await seedProduct({ name: "Active", productType: "finished" });
    const outOfRange = await seedProduct({ name: "Idle", productType: "finished" });
    await seedLog(String(inRange._id), new Date("2026-05-20T03:00:00Z"), 7, "stock-in");
    await seedLog(String(outOfRange._id), new Date("2026-04-01T03:00:00Z"), 7, "stock-in");

    const rows = await listGroceryStockMovements({
      startDate: "2026-05-20",
      endDate: "2026-05-20",
    });

    expect(rows.map((r) => r.productName)).toEqual(["Active"]);
    expect(rows[0]?.inPcs).toBe(7);
  });

  it("filters by product-name search (case-insensitive)", async () => {
    await seedProduct({ name: "C1-PS", productType: "finished" });
    await seedProduct({ name: "Other", productType: "finished" });

    const rows = await listGroceryStockMovements({ search: "c1" });

    expect(rows.map((r) => r.productName)).toEqual(["C1-PS"]);
  });

  it("excludes non-finished (bodega) products", async () => {
    await seedProduct({ name: "RawOnly", productType: "raw" });
    await seedProduct({ name: "FinishedOnly", productType: "finished" });

    const rows = await listGroceryStockMovements({});

    expect(rows.map((r) => r.productName)).toEqual(["FinishedOnly"]);
  });
});

describe("listBodegaStockMovements", () => {
  it("returns only raw and supply products", async () => {
    await seedProduct({ name: "Finished", productType: "finished" });
    await seedProduct({ name: "Raw", productType: "raw" });
    await seedProduct({ name: "Supply", productType: "supply" });

    const rows = await listBodegaStockMovements({});

    expect(rows.map((r) => r.productName).sort()).toEqual(["Raw", "Supply"]);
  });
});
