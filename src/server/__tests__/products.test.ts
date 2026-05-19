/**
 * Integration tests for `src/server/products.ts`.
 *
 * These tests drive the server actions against a real (in-memory) MongoDB
 * via `mongodb-memory-server`, so we exercise the actual Mongoose models,
 * indexes, and query semantics. Cross-cutting concerns (auth, audit,
 * rate-limiting, `revalidatePath`, branch resolver) are replaced with
 * lightweight stubs because they are not the subject under test.
 */
import mongoose, { Types } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setupMongoMemory } from "./_helpers/mongo-memory";
import {
  auditMock,
  checkRateLimitMock,
  getActiveBranchIdMock,
  installServerActionMocks,
  resetServerActionMocks,
  revalidatePathMock,
} from "./_helpers/mocks";

installServerActionMocks();

import {
  adjustStock,
  addBodegaStock,
  createProduct,
  deleteProduct,
  getProduct,
  listAvailableProducts,
  listProductCategoryNames,
  listProductsPaged,
  stockInProduct,
  updateProduct,
} from "@/server/products";
import Category from "@/models/Category";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Product from "@/models/Product";
import Sale from "@/models/Sale";
import SliceRecord from "@/models/SliceRecord";
import StandardPack from "@/models/StandardPack";

setupMongoMemory();

beforeEach(() => {
  resetServerActionMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

async function seedProduct(
  overrides: Partial<{
    name: string;
    category: string;
    price: number;
    cost: number;
    stock: number;
    branchId: string;
    available: boolean;
  }> = {},
) {
  return Product.create({
    name: overrides.name ?? "Chicken Wing",
    productCode: "P-001",
    category: overrides.category ?? "Bodega",
    productType: "finished",
    unit: "piece",
    price: 12000,
    cost: overrides.cost ?? 5000,
    stock: overrides.stock ?? 10,
    lowStockAlert: 2,
    branchId: overrides.branchId ?? "main",
    available: overrides.available ?? true,
    ...overrides,
  });
}

describe("listProductsPaged + listProductCategoryNames", () => {
  it("returns paged products scoped to the active branch", async () => {
    await seedProduct({ name: "A", category: "Cat" });
    await seedProduct({ name: "B", category: "Cat" });
    await seedProduct({ name: "C", category: "Other", branchId: "other" });

    const result = await listProductsPaged({ page: 1, limit: 1 });
    expect(result.total).toBe(2);
    expect(result.totalPages).toBe(2);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.name).toBe("A");
  });

  it("honours category and search filters and escapes regex metacharacters", async () => {
    await seedProduct({ name: "Spicy.Wing", category: "Hot" });
    await seedProduct({ name: "Sweet Wing", category: "Hot" });
    await seedProduct({ name: "Plain Wing", category: "Cold" });

    const result = await listProductsPaged({
      category: "Hot",
      search: "Spicy.",
    });
    expect(result.total).toBe(1);
    expect(result.items[0]?.name).toBe("Spicy.Wing");
  });

  it("clamps page / limit values to sane bounds", async () => {
    await seedProduct({ name: "A" });

    const result = await listProductsPaged({ page: -3, limit: 0 });
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
  });

  it("returns distinct category names for the active branch, sorted", async () => {
    await seedProduct({ name: "A", category: "Bravo" });
    await seedProduct({ name: "B", category: "Alpha" });
    await seedProduct({ name: "C", category: "Alpha" });

    const names = await listProductCategoryNames();
    expect(names).toEqual(["Alpha", "Bravo"]);
  });
});

describe("listAvailableProducts + getProduct", () => {
  it("only returns available products in the branch", async () => {
    await seedProduct({ name: "A", available: true });
    await seedProduct({ name: "B", available: false });
    await seedProduct({ name: "C", branchId: "other", available: true });

    const items = await listAvailableProducts();
    expect(items.map((item) => item.name)).toEqual(["A"]);
  });

  it("looks products up by id and returns null when missing", async () => {
    const created = await seedProduct({ name: "Lookup" });
    const found = await getProduct(String(created._id));
    expect(found?.name).toBe("Lookup");

    const missing = await getProduct(new Types.ObjectId().toString());
    expect(missing).toBeNull();
  });
});

describe("createProduct", () => {
  it("creates a product, upserts its category, and logs initial stock", async () => {
    const result = await createProduct({
      name: "Wings",
      category: "Bodega",
      productType: "finished",
      price: 25000,
      cost: 10000,
      stock: 5,
      lowStockAlert: 1,
      available: true,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.product.name).toBe("Wings");
    expect(result.product.branchId).toBe("main");
    expect(result.product.isFinishedGood).toBe(true);
    expect(result.product.isRawMaterial).toBe(false);

    const category = await Category.findOne({ name: "Bodega" }).lean();
    expect(category).not.toBeNull();
    expect(category?.active).toBe(true);

    const logs = await InventoryLog.find({}).lean();
    expect(logs).toHaveLength(1);
    expect(logs[0]?.action).toBe("stock-in");
    expect(logs[0]?.quantity).toBe(5);

    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "product.create" }),
    );
  });

  it("infers raw-material flag for raw product types", async () => {
    const result = await createProduct({
      name: "Whole Chicken",
      category: "Raw",
      productType: "raw",
      isRawMaterial: false,
      isFinishedGood: false,
      price: 30000,
      cost: 20000,
      stock: 0,
      lowStockAlert: 0,
      available: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.product.isRawMaterial).toBe(true);
      expect(result.product.isFinishedGood).toBe(false);
    }
  });

  it("returns an error result for invalid input", async () => {
    const result = await createProduct({
      name: "",
      category: "",
      price: 0,
    } as never);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/required/i);
  });
});

describe("updateProduct", () => {
  it("updates fields, upserts the new category, and logs stock adjustments", async () => {
    const created = await seedProduct({ name: "Old", category: "Cat", stock: 4 });

    const result = await updateProduct(String(created._id), {
      name: "New",
      category: "NewCat",
      productType: "finished",
      price: 50000,
      cost: 25000,
      stock: 9,
      lowStockAlert: 1,
      available: true,
    });
    expect(result.ok).toBe(true);

    const reloaded = await Product.findById(created._id).lean();
    expect(reloaded?.name).toBe("New");
    expect(reloaded?.stock).toBe(9);

    const category = await Category.findOne({ name: "NewCat" }).lean();
    expect(category).not.toBeNull();

    const log = await InventoryLog.findOne({ action: "adjustment" }).lean();
    expect(log).not.toBeNull();
    expect(log?.quantity).toBe(5);
  });

  it("returns a not-found error when the id has no match in the branch", async () => {
    const result = await updateProduct(new Types.ObjectId().toString(), {
      name: "X",
      category: "Y",
      productType: "finished",
      price: 1,
      cost: 0,
      stock: 0,
      lowStockAlert: 0,
      available: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not found/i);
  });
});

describe("deleteProduct", () => {
  it("removes the product and clears references on historical documents", async () => {
    const product = await seedProduct({ name: "ToDelete" });
    const productId = new mongoose.Types.ObjectId(String(product._id));
    await Order.create({
      orderNumber: "ORD-1",
      branchId: "main",
      orderType: "dine-in",
      status: "completed",
      items: [
        {
          productId,
          name: "ToDelete",
          quantity: 1,
          price: 10,
          cost: 5,
          subtotal: 10,
        },
      ],
      subtotal: 10,
      total: 10,
      paymentStatus: "paid",
    });
    await Sale.create({
      receiptNumber: "R1",
      saleDate: new Date(),
      customerName: "C",
      source: "whole",
      items: [
        {
          productId,
          productName: "ToDelete",
          category: "",
          quantity: 1,
          price: 10,
          cost: 5,
          lineTotal: 10,
          lineCost: 5,
        },
      ],
      subtotal: 10,
      discount: 0,
      total: 10,
    });
    await SliceRecord.create({
      productionNumber: "P1",
      mainProduct: productId,
      mainProductName: "Main",
      slicedProduct: productId,
      slicedProductName: "Sliced",
      slicingDate: new Date(),
      rawUnitCost: 0,
      rawTotalCost: 0,
      marinadeCost: 0,
      packagingCost: 0,
      laborCost: 0,
      otherCost: 0,
      totalProductionCost: 0,
      costPerUnit: 0,
      outputs: [],
    });
    await StandardPack.create({
      wholeChicken: productId,
      wholeChickenName: "Whole",
      product: productId,
      productName: "Sliced",
      chickenSizeType: "L",
    });

    const result = await deleteProduct(String(product._id));
    expect(result.ok).toBe(true);

    const order = await Order.findOne({}).lean();
    expect(order?.items[0]?.productId).toBeNull();

    const sale = await Sale.findOne({}).lean();
    expect(sale?.items[0]?.productId).toBeNull();

    const slice = await SliceRecord.findOne({}).lean();
    expect(slice?.mainProduct).toBeNull();
    expect(slice?.slicedProduct).toBeNull();

    const pack = await StandardPack.findOne({}).lean();
    expect(pack?.wholeChicken).toBeNull();
    expect(pack?.product).toBeNull();

    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "product.delete" }),
    );
  });

  it("treats a missing id as a no-op success", async () => {
    const result = await deleteProduct(new Types.ObjectId().toString());
    expect(result.ok).toBe(true);
  });
});

describe("stockInProduct", () => {
  it("adds stock and writes an inventory log row", async () => {
    const created = await seedProduct({ stock: 2 });
    const result = await stockInProduct({
      productId: String(created._id),
      pcs: 3,
      bags: 0,
      kilos: 0,
      remarks: "Restock",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.stock).toBe(5);

    const log = await InventoryLog.findOne({ action: "stock-in" }).lean();
    expect(log?.quantity).toBe(3);
    expect(log?.reason).toBe("Restock");
  });

  it("re-enables an unavailable product when stock becomes positive", async () => {
    const created = await seedProduct({ stock: 0, available: false });
    const result = await stockInProduct({
      productId: String(created._id),
      pcs: 4,
      bags: 0,
      kilos: 0,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.available).toBe(true);
  });

  it("returns the product unchanged when no pieces are provided", async () => {
    const created = await seedProduct({ stock: 7 });
    const result = await stockInProduct({
      productId: String(created._id),
      pcs: 0,
      bags: 0,
      kilos: 0,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.stock).toBe(7);
    const log = await InventoryLog.findOne({ action: "stock-in" }).lean();
    expect(log).toBeNull();
  });

  it("returns an error when the product does not exist in the branch", async () => {
    const result = await stockInProduct({
      productId: new Types.ObjectId().toString(),
      pcs: 1,
      bags: 0,
      kilos: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not found/i);
  });

  it("propagates the rate-limit error when the limiter blocks", async () => {
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 60_000,
    });
    const created = await seedProduct({ stock: 1 });
    const result = await stockInProduct({
      productId: String(created._id),
      pcs: 1,
      bags: 0,
      kilos: 0,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Too many requests/);
  });
});

describe("addBodegaStock", () => {
  it("adds bodega stock and audits the change", async () => {
    const created = await seedProduct({ stock: 1 });
    const result = await addBodegaStock({
      productId: String(created._id),
      quantity: 4,
      dateIn: "2026-01-01",
      remarks: "Bodega refill",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.stock).toBe(5);

    const log = await InventoryLog.findOne({}).lean();
    expect(log?.reason).toBe("Bodega refill");
    expect(auditMock).toHaveBeenCalledWith(
      expect.objectContaining({ action: "inventory.stock_in" }),
    );
  });

  it("rejects zero or negative quantities", async () => {
    const created = await seedProduct({ stock: 0 });
    const result = await addBodegaStock({
      productId: String(created._id),
      quantity: 0,
    });
    expect(result.ok).toBe(false);
  });

  it("returns an error for an unknown product", async () => {
    const result = await addBodegaStock({
      productId: new Types.ObjectId().toString(),
      quantity: 2,
    });
    expect(result.ok).toBe(false);
  });
});

describe("adjustStock", () => {
  it("applies stock-out and clamps at zero", async () => {
    const created = await seedProduct({ stock: 3 });
    const result = await adjustStock({
      productId: String(created._id),
      quantity: 10,
      action: "stock-out",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.stock).toBe(0);
    expect(result.data.available).toBe(false);

    const log = await InventoryLog.findOne({}).lean();
    expect(log?.action).toBe("stock-out");
  });

  it("applies an absolute adjustment using the provided quantity", async () => {
    const created = await seedProduct({ stock: 2 });
    const result = await adjustStock({
      productId: String(created._id),
      quantity: 9,
      action: "adjustment",
      reason: "Recount",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.stock).toBe(9);
  });

  it("rejects non-adjustment actions with zero quantity", async () => {
    const created = await seedProduct({ stock: 5 });
    const result = await adjustStock({
      productId: String(created._id),
      quantity: 0,
      action: "waste",
    });
    expect(result.ok).toBe(false);
  });

  it("returns an error when the product is missing", async () => {
    const result = await adjustStock({
      productId: new Types.ObjectId().toString(),
      quantity: 1,
      action: "stock-in",
    });
    expect(result.ok).toBe(false);
  });
});
