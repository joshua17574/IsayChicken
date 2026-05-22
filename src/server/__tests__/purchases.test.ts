/**
 * Tests for `src/server/purchases.ts` — the supplier/DR receiving flow.
 */
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { resetServerActionMocks } from "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import {
  createPurchaseBatch,
  deletePurchaseBatch,
  getPurchaseBatch,
  listPurchaseBatchesPaged,
  receivePurchaseBatch,
  summarizePurchaseBatches,
  updatePurchaseBatch,
} from "@/server/purchases";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import PurchaseBatch from "@/models/PurchaseBatch";
import Supplier from "@/models/Supplier";

setupMongoMemory();

beforeEach(() => resetServerActionMocks());

async function seedProduct(
  overrides: Partial<{ name: string; stock: number; cost: number; available: boolean }> = {},
) {
  return Product.create({
    name: overrides.name ?? "Item",
    category: "Raw",
    productType: "raw",
    unit: "kilo",
    price: 12000,
    cost: overrides.cost ?? 8000,
    stock: overrides.stock ?? 0,
    lowStockAlert: 0,
    branchId: "main",
    available: overrides.available ?? true,
  });
}

function defaultPurchaseInput(
  overrides: Partial<{
    date: string;
    supplierId: string;
    supplierName: string;
    drNumber: string;
    status: "pending_receiving" | "received" | "partial" | "cancelled";
    items: Array<{
      productId?: string;
      name: string;
      orderedQuantity?: number;
      receivedQuantity?: number;
      quantity?: number;
      unitCost?: number;
      unitPrice?: number;
      unit?: "piece" | "kilo" | "pack" | "bag";
      destination?: "bodega" | "grocery";
    }>;
  }> = {},
) {
  return {
    date: overrides.date ?? "2026-04-01",
    supplierId: overrides.supplierId ?? "",
    supplierName: overrides.supplierName ?? "Acme Suppliers",
    drNumber: overrides.drNumber ?? "DR-001",
    status: overrides.status ?? "pending_receiving",
    items: overrides.items ?? [
      {
        name: "Whole Chicken",
        orderedQuantity: 10,
        unitCost: 10000,
        unit: "kilo" as const,
      },
    ],
    notes: "",
  };
}

describe("listPurchaseBatchesPaged + summarizePurchaseBatches", () => {
  beforeEach(async () => {
    await PurchaseBatch.create([
      {
        date: new Date("2026-01-15"),
        supplierName: "S1",
        drNumber: "DR-1",
        status: "received",
        items: [
          {
            name: "A",
            unit: "piece",
            orderedQuantity: 5,
            receivedQuantity: 5,
            varianceQuantity: 0,
            quantity: 5,
            unitPrice: 1000,
            unitCost: 1000,
            subtotal: 5000,
          },
        ],
        totalItems: 5,
        totalAmount: 5000,
      },
      {
        date: new Date("2026-02-10"),
        supplierName: "S2",
        drNumber: "DR-2",
        status: "received",
        items: [
          {
            name: "B",
            unit: "piece",
            orderedQuantity: 3,
            receivedQuantity: 3,
            varianceQuantity: 0,
            quantity: 3,
            unitPrice: 2000,
            unitCost: 2000,
            subtotal: 6000,
          },
        ],
        totalItems: 3,
        totalAmount: 6000,
      },
    ]);
  });

  it("filters by date range", async () => {
    const result = await listPurchaseBatchesPaged({
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    expect(result.total).toBe(1);
    expect(result.items[0]?.drNumber).toBe("DR-2");
  });

  it("filters by min / max total amount", async () => {
    const result = await listPurchaseBatchesPaged({ minTotal: 5500 });
    expect(result.total).toBe(1);

    const allRange = await listPurchaseBatchesPaged({
      minTotal: 1000,
      maxTotal: 7000,
    });
    expect(allRange.total).toBe(2);
  });

  it("summarizes batch counts and totals", async () => {
    const totals = await summarizePurchaseBatches({});
    expect(totals.filteredBatches).toBe(2);
    expect(totals.totalItems).toBe(8);
    expect(totals.grandTotal).toBe(11000);
  });
});

describe("getPurchaseBatch", () => {
  it("returns the document or null", async () => {
    const batch = await PurchaseBatch.create({
      date: new Date("2026-01-01"),
      supplierName: "X",
      status: "received",
      items: [],
      totalItems: 0,
      totalAmount: 0,
    });
    const found = await getPurchaseBatch(String(batch._id));
    expect(found?.supplierName).toBe("X");
    expect(await getPurchaseBatch(new Types.ObjectId().toString())).toBeNull();
  });
});

describe("createPurchaseBatch", () => {
  it("stores the batch and computes derived totals", async () => {
    const result = await createPurchaseBatch(defaultPurchaseInput());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.batch.totalItems).toBe(10);
    expect(result.batch.totalAmount).toBe(100000);
    expect(result.batch.items[0]?.unitCost).toBe(10000);
  });

  it("resolves a known supplier id and uses its canonical name", async () => {
    const supplier = await Supplier.create({ name: "Real Supplier" });
    const result = await createPurchaseBatch(
      defaultPurchaseInput({
        supplierId: String(supplier._id),
        supplierName: "ignored",
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.batch.supplierName).toBe("Real Supplier");
  });

  it("rejects invalid dates", async () => {
    const result = await createPurchaseBatch(
      defaultPurchaseInput({ date: "bad" }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Invalid date/);
  });

  it("rejects batches with no items", async () => {
    const result = await createPurchaseBatch(
      defaultPurchaseInput({ items: [] }) as never,
    );
    expect(result.ok).toBe(false);
  });

  // Regression: creating a batch with status "received" must also write the
  // InventoryLog stock-in entries so the items appear under Bodega Stock
  // Movement (raw / supply) without needing to click Receive afterwards.
  it(
    "auto-creates a bodega product and writes a stock-in log when status is 'received'",
    async () => {
      const result = await createPurchaseBatch(
        defaultPurchaseInput({
          status: "received",
          items: [
            {
              name: "Auto Bodega Item",
              orderedQuantity: 7,
              unitCost: 1500,
              unit: "piece" as const,
            },
          ],
        }),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.batch.status).toBe("received");

      const product = await Product.findOne({ name: "Auto Bodega Item" }).lean();
      expect(product?.productType).toBe("raw");
      expect(product?.stock).toBe(7);

      const log = await InventoryLog.findOne({ productId: product?._id }).lean();
      expect(log?.action).toBe("stock-in");
      expect(log?.quantity).toBe(7);
    },
  );

  // Same path but for grocery (finished-good) lines so they show under
  // Grocery Stock Movement.
  it(
    "auto-creates a grocery product and writes a stock-in log for grocery lines on create",
    async () => {
      const result = await createPurchaseBatch(
        defaultPurchaseInput({
          status: "received",
          items: [
            {
              name: "Auto Grocery Item",
              orderedQuantity: 4,
              unitCost: 2500,
              unit: "piece" as const,
              destination: "grocery" as const,
            },
          ],
        }),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.batch.status).toBe("received");

      const product = await Product.findOne({ name: "Auto Grocery Item" }).lean();
      expect(product?.productType).toBe("finished");
      expect(product?.stock).toBe(4);

      const log = await InventoryLog.findOne({ productId: product?._id }).lean();
      expect(log?.action).toBe("stock-in");
      expect(log?.quantity).toBe(4);
    },
  );

  // Sanity check: when status is not "received" we should NOT touch stock
  // — the user has to click Receive (and the existing receive-flow tests
  // cover that path).
  it(
    "does not touch stock when the create status is 'pending_receiving'",
    async () => {
      const result = await createPurchaseBatch(
        defaultPurchaseInput({
          items: [
            {
              name: "Pending Item",
              orderedQuantity: 3,
              unitCost: 1000,
              unit: "piece" as const,
            },
          ],
        }),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.batch.status).toBe("pending_receiving");

      const product = await Product.findOne({ name: "Pending Item" }).lean();
      expect(product).toBeNull();
      const log = await InventoryLog.findOne({}).lean();
      expect(log).toBeNull();
    },
  );
});

describe("updatePurchaseBatch", () => {
  it("updates fields and recomputes totals", async () => {
    const created = await createPurchaseBatch(defaultPurchaseInput());
    if (!created.ok) throw new Error(created.error);
    const result = await updatePurchaseBatch(
      created.batch.id,
      defaultPurchaseInput({
        drNumber: "DR-UPDATED",
        items: [
          {
            name: "Updated",
            orderedQuantity: 2,
            unitCost: 7500,
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.batch.drNumber).toBe("DR-UPDATED");
      expect(result.batch.totalAmount).toBe(15000);
    }
  });

  it("returns an error for missing ids", async () => {
    const result = await updatePurchaseBatch(
      new Types.ObjectId().toString(),
      defaultPurchaseInput(),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not found/);
  });

  it("rejects invalid dates on update", async () => {
    const created = await createPurchaseBatch(defaultPurchaseInput());
    if (!created.ok) throw new Error(created.error);
    const result = await updatePurchaseBatch(created.batch.id, {
      ...defaultPurchaseInput({ date: "no-date" }),
    });
    expect(result.ok).toBe(false);
  });

  it("does not overwrite a status that has already been finalized", async () => {
    const created = await createPurchaseBatch(defaultPurchaseInput());
    if (!created.ok) throw new Error(created.error);
    await PurchaseBatch.findByIdAndUpdate(created.batch.id, {
      status: "received",
    });
    const result = await updatePurchaseBatch(created.batch.id, {
      ...defaultPurchaseInput({ status: "pending_receiving" }),
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.batch.status).toBe("received");
  });
});

describe("receivePurchaseBatch", () => {
  it("marks the batch as received, applies stock-in, and writes inventory logs", async () => {
    const product = await seedProduct({ name: "Whole Chicken", stock: 5, cost: 0 });
    const created = await createPurchaseBatch(
      defaultPurchaseInput({
        items: [
          {
            productId: String(product._id),
            name: product.name,
            orderedQuantity: 4,
            unitCost: 8000,
          },
        ],
      }),
    );
    if (!created.ok) throw new Error(created.error);

    const result = await receivePurchaseBatch(created.batch.id, {
      receivedDate: "2026-04-01",
      status: "received",
      items: [{ index: 0, receivedQuantity: 4, unitCost: 8000 }],
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.batch.status).toBe("received");
    const updatedProduct = await Product.findById(product._id).lean();
    expect(updatedProduct?.stock).toBe(9);
    expect(updatedProduct?.cost).toBe(8000);
    const log = await InventoryLog.findOne({}).lean();
    expect(log?.action).toBe("stock-in");
  });

  it("falls back to 'partial' when at least one item was short", async () => {
    const product = await seedProduct({ name: "Wing", stock: 0 });
    const created = await createPurchaseBatch(
      defaultPurchaseInput({
        items: [
          {
            productId: String(product._id),
            name: product.name,
            orderedQuantity: 5,
            unitCost: 1000,
          },
        ],
      }),
    );
    if (!created.ok) throw new Error(created.error);

    const result = await receivePurchaseBatch(created.batch.id, {
      receivedDate: "",
      status: "received",
      items: [{ index: 0, receivedQuantity: 2 }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.batch.status).toBe("partial");
  });

  it("rejects receiving an already finalized batch", async () => {
    const created = await createPurchaseBatch(defaultPurchaseInput());
    if (!created.ok) throw new Error(created.error);
    await PurchaseBatch.findByIdAndUpdate(created.batch.id, {
      status: "received",
    });
    const result = await receivePurchaseBatch(created.batch.id, {
      items: [{ index: 0, receivedQuantity: 1 }],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already/);
  });

  it("returns a not-found error when the id is bad", async () => {
    const result = await receivePurchaseBatch(
      new Types.ObjectId().toString(),
      { items: [{ index: 0, receivedQuantity: 1 }] },
    );
    expect(result.ok).toBe(false);
  });

  // Regression: purchases entered via the dashboard form have no productId
  // (the form lets users type free-form names + codes). Receiving such a
  // batch must auto-resolve / auto-create a Product and write an
  // InventoryLog so the items appear in the bodega / grocery stock movement
  // views — otherwise the receive button silently does nothing for the
  // common case.
  it(
    "auto-creates a bodega product and writes a stock-in log when items lack productId",
    async () => {
      const created = await createPurchaseBatch(
        defaultPurchaseInput({
          items: [
            {
              name: "Fresh Item",
              orderedQuantity: 4,
              unitCost: 1500,
              unit: "piece" as const,
            },
          ],
        }),
      );
      if (!created.ok) throw new Error(created.error);

      const result = await receivePurchaseBatch(created.batch.id, {
        items: [{ index: 0, receivedQuantity: 4, unitCost: 1500 }],
      });
      expect(result.ok).toBe(true);

      const product = await Product.findOne({ name: "Fresh Item" }).lean();
      expect(product).not.toBeNull();
      // Default destination is "bodega" → maps to productType "raw" so the
      // item shows up under Bodega Stock Movement.
      expect(product?.productType).toBe("raw");
      expect(product?.stock).toBe(4);

      const log = await InventoryLog.findOne({ productId: product?._id }).lean();
      expect(log?.action).toBe("stock-in");
      expect(log?.quantity).toBe(4);
    },
  );

  it(
    "auto-creates a grocery (finished) product when the line's destination is 'grocery'",
    async () => {
      const created = await createPurchaseBatch(
        defaultPurchaseInput({
          items: [
            {
              name: "Ready-to-eat Pack",
              orderedQuantity: 6,
              unitCost: 5000,
              unit: "piece" as const,
              destination: "grocery" as const,
            },
          ],
        }),
      );
      if (!created.ok) throw new Error(created.error);

      const result = await receivePurchaseBatch(created.batch.id, {
        items: [{ index: 0, receivedQuantity: 6, unitCost: 5000 }],
      });
      expect(result.ok).toBe(true);

      const product = await Product.findOne({
        name: "Ready-to-eat Pack",
      }).lean();
      expect(product?.productType).toBe("finished");
      expect(product?.stock).toBe(6);
    },
  );

  it(
    "reuses an existing product by productCode rather than creating a new one",
    async () => {
      const existing = await seedProduct({ name: "Coded Item", stock: 2 });
      await Product.updateOne(
        { _id: existing._id },
        { $set: { productCode: "X-100" } },
      );

      const created = await createPurchaseBatch(
        defaultPurchaseInput({
          items: [
            {
              name: "Coded Item",
              orderedQuantity: 3,
              unitCost: 9000,
              unit: "kilo" as const,
            },
          ],
        }),
      );
      if (!created.ok) throw new Error(created.error);
      // Simulate the form not setting productId but supplying the same code.
      await PurchaseBatch.updateOne(
        { _id: created.batch.id },
        { $set: { "items.0.productCode": "X-100" } },
      );

      const result = await receivePurchaseBatch(created.batch.id, {
        items: [{ index: 0, receivedQuantity: 3, unitCost: 9000 }],
      });
      expect(result.ok).toBe(true);

      const products = await Product.find({ name: "Coded Item" }).lean();
      expect(products).toHaveLength(1);
      expect(products[0]?.stock).toBe(5);
    },
  );

  it(
    "reuses an existing product by case-insensitive name match",
    async () => {
      await seedProduct({ name: "Match Me", stock: 1 });

      const created = await createPurchaseBatch(
        defaultPurchaseInput({
          items: [
            {
              name: "match me",
              orderedQuantity: 2,
              unitCost: 0,
              unit: "kilo" as const,
            },
          ],
        }),
      );
      if (!created.ok) throw new Error(created.error);
      const result = await receivePurchaseBatch(created.batch.id, {
        items: [{ index: 0, receivedQuantity: 2 }],
      });
      expect(result.ok).toBe(true);

      const products = await Product.find({
        name: { $regex: /^match me$/i },
      }).lean();
      expect(products).toHaveLength(1);
      expect(products[0]?.stock).toBe(3);
    },
  );
});

describe("deletePurchaseBatch", () => {
  it("deletes the batch and is idempotent", async () => {
    const created = await createPurchaseBatch(defaultPurchaseInput());
    if (!created.ok) throw new Error(created.error);
    const del = await deletePurchaseBatch(created.batch.id);
    expect(del.ok).toBe(true);
    expect(await PurchaseBatch.findById(created.batch.id)).toBeNull();

    const missing = await deletePurchaseBatch(new Types.ObjectId().toString());
    expect(missing.ok).toBe(true);
  });
});
