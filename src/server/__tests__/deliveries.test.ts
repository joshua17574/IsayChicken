/**
 * Tests for `src/server/deliveries.ts`.
 *
 * Deliveries shares the same shape as purchases but tracks bodega-specific
 * fields (bags / kilos / pieces) and uses the `Delivery` Mongoose model
 * rather than `PurchaseBatch`. We exercise it directly against an
 * in-memory Mongo so we can verify status transitions and inventory
 * side effects.
 */
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { resetServerActionMocks } from "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import {
  createDelivery,
  deleteDelivery,
  getDelivery,
  listDeliveriesPaged,
  receiveDelivery,
  summarizeDeliveries,
  updateDelivery,
} from "@/server/deliveries";
import Delivery from "@/models/Delivery";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import Supplier from "@/models/Supplier";

setupMongoMemory();

beforeEach(() => resetServerActionMocks());

async function seedProduct(
  overrides: Partial<{ name: string; stock: number; cost: number }> = {},
) {
  return Product.create({
    name: overrides.name ?? "Whole",
    category: "Raw",
    productType: "raw",
    unit: "kilo",
    price: 12000,
    cost: overrides.cost ?? 0,
    stock: overrides.stock ?? 0,
    lowStockAlert: 0,
    branchId: "main",
    available: true,
  });
}

function defaultDeliveryInput(
  overrides: Partial<{
    supplierId: string;
    supplierName: string;
    deliveryCode: string;
    receiptNumber: string;
    drNumber: string;
    deliveryDate: string;
    items: Array<{
      productId?: string;
      name: string;
      orderedQuantity?: number;
      receivedQuantity?: number;
      unitCost?: number;
      unit?: "piece" | "kilo" | "pack" | "bag";
    }>;
    totalBags: number;
    totalKilos: number;
    totalPieces: number;
    totalAmount: number;
    status: "pending_receiving" | "received" | "partial" | "cancelled";
  }> = {},
) {
  return {
    supplierId: overrides.supplierId ?? "",
    supplierName: overrides.supplierName ?? "Acme",
    deliveryCode: overrides.deliveryCode ?? "DEL-001",
    receiptNumber: overrides.receiptNumber ?? "REC-001",
    drNumber: overrides.drNumber ?? "DR-001",
    status: overrides.status ?? "pending_receiving",
    items:
      overrides.items ?? [
        {
          name: "Whole Chicken",
          orderedQuantity: 10,
          unitCost: 10000,
          unit: "kilo" as const,
        },
      ],
    totalBags: overrides.totalBags ?? 1,
    totalKilos: overrides.totalKilos ?? 10,
    totalPieces: overrides.totalPieces ?? 0,
    totalAmount: overrides.totalAmount ?? 100000,
    deliveryDate: overrides.deliveryDate ?? "2026-04-15",
    remarks: "",
  };
}

describe("listDeliveriesPaged + summarizeDeliveries", () => {
  beforeEach(async () => {
    await Delivery.create([
      {
        deliveryDate: new Date("2026-01-01"),
        supplier: null,
        supplierName: "S1",
        deliveryCode: "DEL-A1",
        receiptNumber: "R1",
        status: "received",
        items: [],
        totalBags: 2,
        totalKilos: 10,
        totalPieces: 5,
        totalAmount: 1000,
      },
      {
        deliveryDate: new Date("2026-02-01"),
        supplier: null,
        supplierName: "S2",
        deliveryCode: "DEL-B2",
        receiptNumber: "R2",
        status: "received",
        items: [],
        totalBags: 3,
        totalKilos: 0,
        totalPieces: 12,
        totalAmount: 2000,
      },
    ]);
  });

  it("filters by date range", async () => {
    const result = await listDeliveriesPaged({
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    expect(result.total).toBe(1);
    expect(result.items[0]?.deliveryCode).toBe("DEL-B2");
  });

  it("filters by code / receipt number with regex escaping", async () => {
    const byCode = await listDeliveriesPaged({ codeNumber: "DEL-A" });
    expect(byCode.total).toBe(1);
    const byReceipt = await listDeliveriesPaged({ receiptNumber: "R2" });
    expect(byReceipt.total).toBe(1);
  });

  it("summarizes totals across the range", async () => {
    const totals = await summarizeDeliveries({});
    expect(totals.filteredDeliveries).toBe(2);
    expect(totals.totalBags).toBe(5);
    expect(totals.totalKilos).toBe(10);
    expect(totals.totalAmount).toBe(3000);
  });
});

describe("getDelivery", () => {
  it("returns null for missing ids", async () => {
    expect(await getDelivery(new Types.ObjectId().toString())).toBeNull();
  });
});

describe("createDelivery", () => {
  it("creates a delivery, resolves supplier, and computes line totals", async () => {
    const supplier = await Supplier.create({ name: "Real Supplier" });
    const result = await createDelivery(
      defaultDeliveryInput({
        supplierId: String(supplier._id),
        supplierName: "ignored",
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.delivery.supplierName).toBe("Real Supplier");
    expect(result.delivery.totalAmount).toBe(100000);
    expect(result.delivery.items).toHaveLength(1);
  });

  it("rejects when supplier name is empty after trimming", async () => {
    const result = await createDelivery(
      defaultDeliveryInput({ supplierName: "  " }),
    );
    expect(result.ok).toBe(false);
  });

  it("rejects invalid dates", async () => {
    const result = await createDelivery(
      defaultDeliveryInput({ deliveryDate: "not-a-date" }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Invalid delivery date/);
  });

  it("falls back to the form-provided total when no items are present", async () => {
    const result = await createDelivery(
      defaultDeliveryInput({ items: [], totalAmount: 55555 }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.delivery.totalAmount).toBe(55555);
  });
});

describe("updateDelivery", () => {
  it("updates fields and recomputes totals", async () => {
    const created = await createDelivery(defaultDeliveryInput());
    if (!created.ok) throw new Error(created.error);
    const result = await updateDelivery(
      created.delivery.id,
      defaultDeliveryInput({
        items: [
          {
            name: "Updated",
            orderedQuantity: 4,
            unitCost: 7500,
          },
        ],
        receiptNumber: "REC-UPD",
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.delivery.receiptNumber).toBe("REC-UPD");
      expect(result.delivery.totalAmount).toBe(30000);
    }
  });

  it("returns not-found for missing ids", async () => {
    const result = await updateDelivery(
      new Types.ObjectId().toString(),
      defaultDeliveryInput(),
    );
    expect(result.ok).toBe(false);
  });

  it("preserves a previously finalized status", async () => {
    const created = await createDelivery(defaultDeliveryInput());
    if (!created.ok) throw new Error(created.error);
    await Delivery.findByIdAndUpdate(created.delivery.id, { status: "received" });
    const result = await updateDelivery(created.delivery.id, {
      ...defaultDeliveryInput({ status: "pending_receiving" }),
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.delivery.status).toBe("received");
  });
});

describe("receiveDelivery", () => {
  it("applies stock-in, sets received status, and writes inventory logs", async () => {
    const product = await seedProduct({ name: "Whole", stock: 5 });
    const created = await createDelivery(
      defaultDeliveryInput({
        items: [
          {
            productId: String(product._id),
            name: product.name,
            orderedQuantity: 6,
            unitCost: 9000,
          },
        ],
      }),
    );
    if (!created.ok) throw new Error(created.error);
    const result = await receiveDelivery(created.delivery.id, {
      receivedDate: "2026-04-20",
      items: [{ index: 0, receivedQuantity: 6, unitCost: 9000 }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.delivery.status).toBe("received");
    const reloaded = await Product.findById(product._id).lean();
    expect(reloaded?.stock).toBe(11);
    expect(reloaded?.cost).toBe(9000);
    const log = await InventoryLog.findOne({}).lean();
    expect(log?.action).toBe("stock-in");
  });

  it("returns 'partial' status when there is a shortage", async () => {
    const product = await seedProduct({ name: "Wing", stock: 0 });
    const created = await createDelivery(
      defaultDeliveryInput({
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
    const result = await receiveDelivery(created.delivery.id, {
      items: [{ index: 0, receivedQuantity: 2 }],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.delivery.status).toBe("partial");
  });

  it("rejects receiving a finalized delivery", async () => {
    const created = await createDelivery(defaultDeliveryInput());
    if (!created.ok) throw new Error(created.error);
    await Delivery.findByIdAndUpdate(created.delivery.id, { status: "received" });
    const result = await receiveDelivery(created.delivery.id, {
      items: [{ index: 0, receivedQuantity: 1 }],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/already/);
  });

  it("returns not-found for missing ids", async () => {
    const result = await receiveDelivery(new Types.ObjectId().toString(), {
      items: [{ index: 0, receivedQuantity: 1 }],
    });
    expect(result.ok).toBe(false);
  });
});

describe("deleteDelivery", () => {
  it("deletes the delivery and is idempotent for missing ids", async () => {
    const created = await createDelivery(defaultDeliveryInput());
    if (!created.ok) throw new Error(created.error);
    const del = await deleteDelivery(created.delivery.id);
    expect(del.ok).toBe(true);
    expect(await Delivery.findById(created.delivery.id)).toBeNull();

    const missing = await deleteDelivery(new Types.ObjectId().toString());
    expect(missing.ok).toBe(true);
  });
});
