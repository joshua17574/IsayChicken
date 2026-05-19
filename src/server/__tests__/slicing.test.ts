/**
 * Integration tests for `src/server/slicing.ts` covering both the slice
 * record CRUD surface and the standard-pack CRUD surface. Tests drive the
 * server actions against a real Mongo via `mongodb-memory-server`.
 */
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { resetServerActionMocks } from "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import {
  createSliceRecord,
  createStandardPack,
  deleteSliceRecord,
  deleteStandardPack,
  getSliceRecord,
  getStandardPack,
  listSliceDailySummary,
  listSliceRecordsPaged,
  listStandardPacksPaged,
  listStandardPackSizeTypes,
  summarizeSliceRecords,
  updateSliceRecord,
  updateStandardPack,
} from "@/server/slicing";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import SliceRecord from "@/models/SliceRecord";
import StandardPack from "@/models/StandardPack";

setupMongoMemory();

beforeEach(() => resetServerActionMocks());

async function seedProduct(
  overrides: Partial<{
    name: string;
    cost: number;
    stock: number;
    branchId: string;
    productType: "raw" | "finished" | "supply";
  }> = {},
) {
  return Product.create({
    name: overrides.name ?? "Chicken",
    category: "Raw",
    productType: overrides.productType ?? "raw",
    unit: "kilo",
    price: 50000,
    cost: overrides.cost ?? 30000,
    stock: overrides.stock ?? 100,
    lowStockAlert: 5,
    branchId: overrides.branchId ?? "main",
    available: true,
  });
}

function defaultSliceInput(
  overrides: Partial<{
    mainProductId: string;
    mainProductName: string;
    slicedProductId: string;
    slicedProductName: string;
    quantityToSlice: number;
    actualSlicedPcs: number;
    actualPacks: number;
    marinadeCost: number;
    packagingCost: number;
    laborCost: number;
    otherCost: number;
    slicingDate: string;
    outputs: { productId?: string; productName: string; quantityProduced: number; unit?: "pack" | "piece" | "bag" | "kilo" }[];
    productionNumber: string;
  }> = {},
) {
  return {
    productionNumber: overrides.productionNumber ?? "",
    mainProductId: overrides.mainProductId ?? "",
    mainProductName: overrides.mainProductName ?? "Whole Chicken",
    slicedProductId: overrides.slicedProductId ?? "",
    slicedProductName: overrides.slicedProductName ?? "Sliced Pack",
    quantityToSlice: overrides.quantityToSlice ?? 10,
    actualSlicedPcs: overrides.actualSlicedPcs ?? 8,
    standardPacking: 1,
    actualPacks: overrides.actualPacks ?? 8,
    variance: 0,
    kilos: 0,
    bags: 0,
    butal: 0,
    marinadeCost: overrides.marinadeCost ?? 0,
    packagingCost: overrides.packagingCost ?? 0,
    laborCost: overrides.laborCost ?? 0,
    otherCost: overrides.otherCost ?? 0,
    outputs: overrides.outputs,
    slicingDate: overrides.slicingDate ?? "2026-01-15",
  };
}

describe("listSliceRecordsPaged + summarizeSliceRecords + listSliceDailySummary", () => {
  beforeEach(async () => {
    await SliceRecord.create([
      {
        productionNumber: "P1",
        mainProduct: null,
        mainProductName: "Whole Chicken",
        slicedProduct: null,
        slicedProductName: "Sliced A",
        quantityToSlice: 10,
        actualSlicedPcs: 9,
        standardPacking: 1,
        actualPacks: 9,
        variance: -1,
        kilos: 5,
        bags: 2,
        butal: 0,
        rawUnitCost: 100,
        rawTotalCost: 1000,
        marinadeCost: 0,
        packagingCost: 0,
        laborCost: 0,
        otherCost: 0,
        totalProductionCost: 1000,
        costPerUnit: 111,
        outputs: [],
        slicingDate: new Date("2026-01-01T00:00:00Z"),
      },
      {
        productionNumber: "P2",
        mainProductName: "Whole Chicken",
        slicedProductName: "Sliced B",
        quantityToSlice: 4,
        actualSlicedPcs: 4,
        standardPacking: 1,
        actualPacks: 4,
        variance: 0,
        kilos: 2,
        bags: 1,
        butal: 0,
        rawUnitCost: 100,
        rawTotalCost: 400,
        marinadeCost: 0,
        packagingCost: 0,
        laborCost: 0,
        otherCost: 0,
        totalProductionCost: 400,
        costPerUnit: 100,
        outputs: [],
        slicingDate: new Date("2026-02-01T00:00:00Z"),
      },
    ]);
  });

  it("filters by start and end dates and paginates", async () => {
    const result = await listSliceRecordsPaged({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(result.total).toBe(1);
    expect(result.items[0]?.productionNumber).toBe("P1");
  });

  it("summarizes totals across the filter range", async () => {
    const totals = await summarizeSliceRecords({});
    expect(totals.count).toBe(2);
    expect(totals.quantityToSlice).toBe(14);
    expect(totals.actualSlicedPcs).toBe(13);
    expect(totals.variance).toBe(-1);
    expect(totals.bags).toBe(3);
  });

  it("returns daily summary buckets", async () => {
    const rows = await listSliceDailySummary({});
    expect(rows).toHaveLength(2);
    expect(rows[0]?.date).toBe("2026-02-01");
    expect(rows[1]?.date).toBe("2026-01-01");
  });

  it("returns empty summary when filter matches nothing", async () => {
    const totals = await summarizeSliceRecords({
      startDate: "1999-01-01",
      endDate: "1999-12-31",
    });
    expect(totals.count).toBe(0);
    expect(totals.actualPacks).toBe(0);
  });
});

describe("getSliceRecord", () => {
  it("returns null for missing ids", async () => {
    expect(await getSliceRecord(new Types.ObjectId().toString())).toBeNull();
  });
});

describe("createSliceRecord", () => {
  it("deducts raw stock, restocks the finished product, and writes inventory logs", async () => {
    const raw = await seedProduct({ name: "Whole Chicken", cost: 20000, stock: 50 });
    const finished = await seedProduct({
      name: "Sliced Pack",
      cost: 0,
      stock: 0,
      productType: "finished",
    });

    const result = await createSliceRecord(
      defaultSliceInput({
        mainProductId: String(raw._id),
        mainProductName: raw.name,
        slicedProductId: String(finished._id),
        slicedProductName: finished.name,
        quantityToSlice: 5,
        actualSlicedPcs: 8,
        actualPacks: 8,
        marinadeCost: 1000,
        packagingCost: 500,
        laborCost: 500,
        otherCost: 0,
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const reloadedRaw = await Product.findById(raw._id).lean();
    expect(reloadedRaw?.stock).toBe(45);

    const reloadedFinished = await Product.findById(finished._id).lean();
    expect(reloadedFinished?.stock).toBe(8);

    const logs = await InventoryLog.find({}).sort({ createdAt: 1 }).lean();
    const actions = logs.map((log) => log.action).sort();
    expect(actions).toEqual(["production-in", "production-out"]);

    expect(result.record.productionNumber).toMatch(/^PROD-/);
    expect(result.record.outputs).toHaveLength(1);
    expect(result.record.totalProductionCost).toBeGreaterThan(0);
  });

  it("blocks production when raw stock is insufficient", async () => {
    const raw = await seedProduct({ name: "Tiny Stock", stock: 1, cost: 100 });
    const result = await createSliceRecord(
      defaultSliceInput({
        mainProductId: String(raw._id),
        mainProductName: raw.name,
        quantityToSlice: 5,
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Insufficient raw stock/);
  });

  it("rejects an invalid slicing date", async () => {
    const result = await createSliceRecord(
      defaultSliceInput({ slicingDate: "not-a-date" }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Invalid/);
  });

  it("respects an explicit production number and explicit outputs", async () => {
    const raw = await seedProduct({ name: "Whole", stock: 100, cost: 100 });
    const finished = await seedProduct({
      name: "Output A",
      stock: 0,
      cost: 0,
      productType: "finished",
    });
    const result = await createSliceRecord(
      defaultSliceInput({
        productionNumber: "MANUAL-1",
        mainProductId: String(raw._id),
        slicedProductName: "fallback",
        quantityToSlice: 1,
        outputs: [
          {
            productId: String(finished._id),
            productName: "Output A",
            quantityProduced: 4,
            unit: "pack",
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.record.productionNumber).toBe("MANUAL-1");
      expect(result.record.outputs).toHaveLength(1);
      expect(result.record.outputs[0]?.quantityProduced).toBe(4);
    }
  });

  it("returns an error result when validation fails", async () => {
    const result = await createSliceRecord(
      defaultSliceInput({ mainProductName: "" }) as never,
    );
    expect(result.ok).toBe(false);
  });
});

describe("updateSliceRecord", () => {
  it("recomputes derived totals and persists changes", async () => {
    const raw = await seedProduct({ name: "Raw", cost: 100, stock: 50 });
    const finished = await seedProduct({
      name: "Finished",
      stock: 0,
      cost: 0,
      productType: "finished",
    });
    const created = await createSliceRecord(
      defaultSliceInput({
        mainProductId: String(raw._id),
        slicedProductId: String(finished._id),
        slicedProductName: finished.name,
        quantityToSlice: 4,
        actualPacks: 4,
      }),
    );
    if (!created.ok) throw new Error(created.error);

    const updated = await updateSliceRecord(created.record.id, {
      ...defaultSliceInput({
        mainProductId: String(raw._id),
        slicedProductId: String(finished._id),
        slicedProductName: finished.name,
        quantityToSlice: 4,
        actualPacks: 6,
        marinadeCost: 1200,
        packagingCost: 0,
        laborCost: 0,
        otherCost: 0,
      }),
      productionNumber: "MANUAL-UPDATED",
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.record.productionNumber).toBe("MANUAL-UPDATED");
      expect(updated.record.actualPacks).toBe(6);
    }
  });

  it("returns not-found when the id is missing", async () => {
    const result = await updateSliceRecord(
      new Types.ObjectId().toString(),
      defaultSliceInput(),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not found/i);
  });

  it("rejects invalid dates on update", async () => {
    const raw = await seedProduct({ name: "Raw", stock: 5 });
    const created = await createSliceRecord(
      defaultSliceInput({
        mainProductId: String(raw._id),
        quantityToSlice: 1,
      }),
    );
    if (!created.ok) throw new Error(created.error);
    const updated = await updateSliceRecord(created.record.id, {
      ...defaultSliceInput({ mainProductId: String(raw._id) }),
      slicingDate: "bad-date",
    });
    expect(updated.ok).toBe(false);
  });
});

describe("deleteSliceRecord", () => {
  it("removes the slice record", async () => {
    const raw = await seedProduct({ name: "Raw" });
    const created = await createSliceRecord(
      defaultSliceInput({
        mainProductId: String(raw._id),
        quantityToSlice: 1,
      }),
    );
    if (!created.ok) throw new Error(created.error);
    const del = await deleteSliceRecord(created.record.id);
    expect(del.ok).toBe(true);
    expect(await SliceRecord.findById(created.record.id).lean()).toBeNull();
  });

  it("succeeds when the id does not exist", async () => {
    const result = await deleteSliceRecord(new Types.ObjectId().toString());
    expect(result.ok).toBe(true);
  });
});

describe("StandardPack CRUD", () => {
  it("creates a standard pack tied to existing products", async () => {
    const whole = await seedProduct({ name: "Whole", productType: "raw" });
    const product = await seedProduct({
      name: "Pack",
      productType: "finished",
    });
    const result = await createStandardPack({
      wholeChickenId: String(whole._id),
      wholeChickenName: whole.name,
      productId: String(product._id),
      productName: product.name,
      standardPacking: 4,
      standardSlice: 8,
      chickenSizeType: "Large",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.pack.chickenSizeType).toBe("Large");
      expect(result.pack.standardPacking).toBe(4);
    }
  });

  it("falls back to '-' size type when blank", async () => {
    const whole = await seedProduct({ name: "Whole" });
    const product = await seedProduct({ name: "Pack" });
    const result = await createStandardPack({
      wholeChickenId: String(whole._id),
      wholeChickenName: whole.name,
      productId: String(product._id),
      productName: product.name,
      standardPacking: 0,
      standardSlice: 0,
      chickenSizeType: "  ",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pack.chickenSizeType).toBe("-");
  });

  it("returns a validation error when both names are missing", async () => {
    const result = await createStandardPack({
      wholeChickenName: "",
      productName: "",
    } as never);
    expect(result.ok).toBe(false);
  });

  it("lists, filters, and paginates standard packs", async () => {
    await StandardPack.create([
      {
        wholeChicken: null,
        wholeChickenName: "Whole",
        product: null,
        productName: "A",
        standardPacking: 1,
        standardSlice: 1,
        chickenSizeType: "Large",
      },
      {
        wholeChicken: null,
        wholeChickenName: "Whole",
        product: null,
        productName: "B",
        standardPacking: 1,
        standardSlice: 1,
        chickenSizeType: "Small",
      },
    ]);
    const all = await listStandardPacksPaged({});
    expect(all.total).toBe(2);
    const filtered = await listStandardPacksPaged({
      chickenSizeType: "Large",
    });
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.productName).toBe("A");
    const sizes = await listStandardPackSizeTypes();
    expect(sizes.sort()).toEqual(["Large", "Small"]);
  });

  it("returns null for a missing getStandardPack id", async () => {
    expect(await getStandardPack(new Types.ObjectId().toString())).toBeNull();
  });

  it("updates an existing pack and returns not-found for missing ids", async () => {
    const whole = await seedProduct({ name: "Whole" });
    const product = await seedProduct({ name: "Pack" });
    const created = await createStandardPack({
      wholeChickenId: String(whole._id),
      wholeChickenName: whole.name,
      productId: String(product._id),
      productName: product.name,
      standardPacking: 1,
      standardSlice: 1,
      chickenSizeType: "Small",
    });
    if (!created.ok) throw new Error(created.error);
    const updated = await updateStandardPack(created.pack.id, {
      wholeChickenId: String(whole._id),
      wholeChickenName: whole.name,
      productId: String(product._id),
      productName: product.name,
      standardPacking: 5,
      standardSlice: 10,
      chickenSizeType: "Medium",
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.pack.standardPacking).toBe(5);
      expect(updated.pack.chickenSizeType).toBe("Medium");
    }

    const notFound = await updateStandardPack(
      new Types.ObjectId().toString(),
      {
        wholeChickenId: String(whole._id),
        wholeChickenName: whole.name,
        productId: String(product._id),
        productName: product.name,
        standardPacking: 1,
        standardSlice: 1,
        chickenSizeType: "Small",
      },
    );
    expect(notFound.ok).toBe(false);
  });

  it("deletes a pack and treats missing ids as success", async () => {
    const whole = await seedProduct({ name: "W" });
    const product = await seedProduct({ name: "P" });
    const created = await createStandardPack({
      wholeChickenId: String(whole._id),
      wholeChickenName: whole.name,
      productId: String(product._id),
      productName: product.name,
      standardPacking: 1,
      standardSlice: 1,
      chickenSizeType: "x",
    });
    if (!created.ok) throw new Error(created.error);

    const del = await deleteStandardPack(created.pack.id);
    expect(del.ok).toBe(true);
    expect(await StandardPack.findById(created.pack.id)).toBeNull();

    const missing = await deleteStandardPack(new Types.ObjectId().toString());
    expect(missing.ok).toBe(true);
  });
});
