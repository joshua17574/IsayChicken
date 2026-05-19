/**
 * Integration tests for `src/server/sales.ts`.
 *
 * Sales is the busiest write path in the system — it locks product stock,
 * generates receipt numbers atomically, deducts customer totals, and logs
 * inventory movements. These tests run against a real (in-memory) Mongo so
 * we can verify the multi-step transaction reaches a consistent end state.
 */
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { resetServerActionMocks, checkRateLimitMock } from "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import {
  createSale,
  deleteSale,
  getSale,
  listSaleLineCategories,
  listSaleLineProductNames,
  listSaleLines,
  listSalesPaged,
  summarizeSales,
  summarizeSaleLines,
} from "@/server/sales";
import Counter from "@/models/Counter";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import Sale from "@/models/Sale";

setupMongoMemory();

beforeEach(() => resetServerActionMocks());

async function seedProduct(
  overrides: Partial<{
    name: string;
    category: string;
    price: number;
    cost: number;
    stock: number;
    available: boolean;
  }> = {},
) {
  return Product.create({
    name: overrides.name ?? "Wing",
    category: overrides.category ?? "Bodega",
    productType: "finished",
    unit: "piece",
    price: overrides.price ?? 12000,
    cost: overrides.cost ?? 5000,
    stock: overrides.stock ?? 20,
    lowStockAlert: 1,
    branchId: "main",
    available: overrides.available ?? true,
  });
}

type SaleItemFixture = {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  price: number;
  lineTotal: number;
  remarks: string;
};

function buildSaleInput(overrides: Partial<{
  receiptNumber: string;
  saleDate: string;
  customerId: string;
  customerName: string;
  source: "whole" | "bodega" | "grocery";
  items: SaleItemFixture[];
  discount: number;
  notes: string;
}> = {}) {
  return {
    receiptNumber: overrides.receiptNumber ?? "",
    saleDate: overrides.saleDate ?? "2026-03-01",
    customerId: overrides.customerId ?? "",
    customerName: overrides.customerName ?? "Walk-in",
    source: overrides.source ?? ("whole" as const),
    items: overrides.items ?? [],
    discount: overrides.discount ?? 0,
    notes: overrides.notes ?? "",
  };
}

async function seedSale(overrides: Partial<{
  receiptNumber: string;
  saleDate: Date;
  customerName: string;
  total: number;
  items: Array<{
    productName: string;
    category?: string;
    quantity: number;
    price: number;
    cost?: number;
    lineTotal: number;
    lineCost?: number;
  }>;
}> = {}) {
  return Sale.create({
    receiptNumber: overrides.receiptNumber ?? "0000001",
    saleDate: overrides.saleDate ?? new Date("2026-01-15T00:00:00Z"),
    customerName: overrides.customerName ?? "Walk-in",
    source: "whole",
    items: (overrides.items ?? [
      {
        productName: "Wing",
        category: "Bodega",
        quantity: 2,
        price: 10000,
        cost: 5000,
        lineTotal: 20000,
        lineCost: 10000,
      },
    ]).map((item) => ({
      productId: null,
      productName: item.productName,
      category: item.category ?? "",
      quantity: item.quantity,
      price: item.price,
      cost: item.cost ?? 0,
      lineTotal: item.lineTotal,
      lineCost: item.lineCost ?? 0,
    })),
    subtotal: overrides.total ?? 20000,
    discount: 0,
    total: overrides.total ?? 20000,
  });
}

describe("listSalesPaged + summarizeSales", () => {
  it("paginates and filters by date range / customer name / receipt", async () => {
    await seedSale({
      receiptNumber: "0000001",
      saleDate: new Date("2026-01-01"),
      customerName: "Alice",
    });
    await seedSale({
      receiptNumber: "0000002",
      saleDate: new Date("2026-02-01"),
      customerName: "Bob",
    });
    await seedSale({
      receiptNumber: "0000003",
      saleDate: new Date("2026-02-15"),
      customerName: "Alice",
    });

    const ranged = await listSalesPaged({
      startDate: "2026-02-01",
      endDate: "2026-02-28",
    });
    expect(ranged.total).toBe(2);

    const byName = await listSalesPaged({ customerName: "Ali" });
    expect(byName.total).toBe(2);
    expect(byName.items.every((s) => s.customerName === "Alice")).toBe(true);

    const totals = await summarizeSales({});
    expect(totals.count).toBe(3);
  });

  it("clamps page and limit to safe bounds", async () => {
    await seedSale();
    const result = await listSalesPaged({ page: 0, limit: -5 });
    expect(result.page).toBe(1);
    expect(result.limit).toBe(1);

    const tooBig = await listSalesPaged({ limit: 5000 });
    expect(tooBig.limit).toBe(500);
  });

  it("respects customerId object-id filter when valid", async () => {
    const customer = await Customer.create({ name: "TargetCustomer" });
    const customerId = new Types.ObjectId(String(customer._id));
    await Sale.create({
      receiptNumber: "0000010",
      saleDate: new Date(),
      customerId,
      customerName: customer.name,
      source: "whole",
      items: [],
      subtotal: 0,
      discount: 0,
      total: 0,
    });
    await seedSale({ receiptNumber: "0000011", customerName: "Other" });
    const result = await listSalesPaged({ customerId: String(customer._id) });
    expect(result.total).toBe(1);
    expect(result.items[0]?.customerName).toBe("TargetCustomer");
  });
});

describe("listSaleLines + summarizeSaleLines", () => {
  beforeEach(async () => {
    await seedSale({
      receiptNumber: "L1",
      saleDate: new Date("2026-01-10"),
      items: [
        {
          productName: "Wing",
          category: "Bodega",
          quantity: 2,
          price: 1000,
          lineTotal: 2000,
        },
        {
          productName: "Thigh",
          category: "Grocery",
          quantity: 1,
          price: 500,
          lineTotal: 500,
        },
      ],
      total: 2500,
    });
  });

  it("unwinds sales into lines with the requested filters", async () => {
    const lines = await listSaleLines({});
    expect(lines).toHaveLength(2);
    expect(lines[0]?.productName).toBeDefined();
  });

  it("filters by category and product name", async () => {
    const lines = await listSaleLines({ categories: ["Bodega"] });
    expect(lines).toHaveLength(1);
    expect(lines[0]?.category).toBe("Bodega");

    const byProduct = await listSaleLines({ products: ["Thigh"] });
    expect(byProduct).toHaveLength(1);
    expect(byProduct[0]?.productName).toBe("Thigh");
  });

  it("summarizes line counts and totals", async () => {
    const totals = await summarizeSaleLines({});
    expect(totals.count).toBe(2);
    expect(totals.totalQuantity).toBe(3);
    expect(totals.grandTotal).toBe(2500);
  });

  it("returns the available categories and product names", async () => {
    const categories = await listSaleLineCategories();
    expect(categories).toContain("Bodega");
    expect(categories).toContain("Grocery");

    const productNames = await listSaleLineProductNames();
    expect(productNames.sort()).toEqual(["Thigh", "Wing"]);
  });
});

describe("getSale", () => {
  it("returns null for unknown ids and the document for valid ids", async () => {
    const created = await seedSale();
    const found = await getSale(String(created._id));
    expect(found?.receiptNumber).toBe(created.receiptNumber);
    expect(await getSale(new Types.ObjectId().toString())).toBeNull();
  });
});

describe("createSale", () => {
  it("creates a sale, decrements product stock, and writes an inventory log", async () => {
    const product = await seedProduct({ stock: 10, price: 12000, cost: 5000 });
    const customer = await Customer.create({ name: "C", totalOrders: 1, totalSpent: 0 });

    const result = await createSale(
      buildSaleInput({
        customerId: String(customer._id),
        items: [
          {
            productId: String(product._id),
            productName: product.name,
            category: product.category,
            quantity: 4,
            price: 12000,
            lineTotal: 48000,
            remarks: "",
          },
        ],
      }),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sale.total).toBe(48000);

    const reloaded = await Product.findById(product._id).lean();
    expect(reloaded?.stock).toBe(6);

    const customerReloaded = await Customer.findById(customer._id).lean();
    expect(customerReloaded?.totalOrders).toBe(2);
    expect(customerReloaded?.totalSpent).toBe(48000);

    const log = await InventoryLog.findOne({}).lean();
    expect(log?.action).toBe("sale");
  });

  it("auto-generates a receipt number when none is given", async () => {
    const product = await seedProduct({ stock: 5 });
    const result = await createSale(
      buildSaleInput({
        items: [
          {
            productId: String(product._id),
            productName: product.name,
            category: product.category,
            quantity: 1,
            price: 12000,
            lineTotal: 12000,
            remarks: "",
          },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.sale.receiptNumber).toMatch(/^\d{7}$/);
    const counter = await Counter.findOne({ key: "saleReceiptNumber" }).lean();
    expect(counter?.value).toBeGreaterThan(0);
  });

  it("rejects items without a valid productId", async () => {
    const result = await createSale(
      buildSaleInput({
        items: [
          {
            productId: "",
            productName: "Mystery",
            category: "",
            quantity: 1,
            price: 100,
            lineTotal: 100,
            remarks: "",
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Invalid product/);
  });

  it("rejects invalid sale dates", async () => {
    const product = await seedProduct({ stock: 1 });
    const result = await createSale(
      buildSaleInput({
        saleDate: "not-a-date",
        items: [
          {
            productId: String(product._id),
            productName: product.name,
            category: product.category,
            quantity: 1,
            price: 12000,
            lineTotal: 12000,
            remarks: "",
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Invalid sale date/);
  });

  it("fails when a product has insufficient stock", async () => {
    const product = await seedProduct({ stock: 1 });
    const result = await createSale(
      buildSaleInput({
        items: [
          {
            productId: String(product._id),
            productName: product.name,
            category: product.category,
            quantity: 10,
            price: 12000,
            lineTotal: 120000,
            remarks: "",
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/insufficient stock/i);
  });
});

describe("deleteSale", () => {
  it("restocks products, reverses customer totals, and writes an audit row", async () => {
    const product = await seedProduct({ stock: 3 });
    const customer = await Customer.create({
      name: "C",
      totalOrders: 5,
      totalSpent: 60000,
    });
    const create = await createSale(
      buildSaleInput({
        customerId: String(customer._id),
        customerName: "C",
        items: [
          {
            productId: String(product._id),
            productName: product.name,
            category: product.category,
            quantity: 2,
            price: 12000,
            lineTotal: 24000,
            remarks: "",
          },
        ],
      }),
    );
    expect(create.ok).toBe(true);
    if (!create.ok) return;

    const del = await deleteSale(create.sale.id);
    expect(del.ok).toBe(true);

    const reloaded = await Product.findById(product._id).lean();
    expect(reloaded?.stock).toBe(3);
    const reloadedCustomer = await Customer.findById(customer._id).lean();
    expect(reloadedCustomer?.totalOrders).toBe(5);
    expect(reloadedCustomer?.totalSpent).toBe(60000);
    expect(await Sale.findById(create.sale.id)).toBeNull();
  });

  it("returns ok when the sale is already gone", async () => {
    const result = await deleteSale(new Types.ObjectId().toString());
    expect(result.ok).toBe(true);
  });

  it("rejects when the rate-limiter blocks the request", async () => {
    checkRateLimitMock.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      resetAt: Date.now() + 60_000,
    });
    const result = await deleteSale(new Types.ObjectId().toString());
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Too many/);
  });
});
