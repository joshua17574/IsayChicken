/**
 * Tests for `src/server/profit.ts` — the read-only aggregation surface that
 * drives the financial dashboards and the Price Analyst report.
 */
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { resetServerActionMocks } from "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import {
  getBodegaProfitReport,
  getComprehensiveIncomeStatement,
  getIncomeStatement,
  getPriceAnalystReport,
  getProductsProfitReport,
} from "@/server/profit";
import ExpenseBodega from "@/models/ExpenseBodega";
import Product from "@/models/Product";
import Sale from "@/models/Sale";

setupMongoMemory();

beforeEach(() => resetServerActionMocks());

async function seedProduct(
  overrides: Partial<{
    name: string;
    category: string;
    cost: number;
    price: number;
  }> = {},
) {
  return Product.create({
    name: overrides.name ?? "P",
    category: overrides.category ?? "Bodega",
    productType: "finished",
    unit: "piece",
    price: overrides.price ?? 1000,
    cost: overrides.cost ?? 500,
    stock: 10,
    lowStockAlert: 0,
    branchId: "main",
    available: true,
  });
}

async function seedSale(
  source: "whole" | "bodega" | "online",
  items: Array<{
    productId?: Types.ObjectId;
    productName: string;
    category: string;
    quantity: number;
    price: number;
    cost?: number;
    lineTotal: number;
    lineCost?: number;
  }>,
  saleDate: Date,
) {
  const subtotal = items.reduce((s, i) => s + i.lineTotal, 0);
  return Sale.create({
    receiptNumber: `R-${Math.random().toString(36).slice(2, 9)}`,
    saleDate,
    customerName: "C",
    source,
    items: items.map((i) => ({
      productId: i.productId ?? null,
      productName: i.productName,
      category: i.category,
      quantity: i.quantity,
      price: i.price,
      cost: i.cost ?? 0,
      lineTotal: i.lineTotal,
      lineCost: i.lineCost ?? 0,
    })),
    subtotal,
    discount: 0,
    total: subtotal,
  });
}

async function seedExpense(date: Date, amount: number, category: string = "Other") {
  return ExpenseBodega.create({
    name: "x",
    category,
    expenseDate: date,
    amount,
    remarks: "",
  });
}

describe("getBodegaProfitReport", () => {
  it("returns an empty report for invalid date strings", async () => {
    const result = await getBodegaProfitReport({
      startDate: "not-a-date",
      endDate: "2026-01-01",
    });
    expect(result.totalRevenue).toBe(0);
    expect(result.daily).toHaveLength(0);
  });

  it("aggregates daily revenue, expenses, and computed net profit", async () => {
    await seedSale("bodega", [
      { productName: "B", category: "Bodega", quantity: 1, price: 1000, lineTotal: 1000 },
    ], new Date("2026-01-01T08:00:00Z"));
    await seedSale("bodega", [
      { productName: "B", category: "Bodega", quantity: 2, price: 2000, lineTotal: 4000 },
    ], new Date("2026-01-02T08:00:00Z"));
    await seedSale("whole", [
      { productName: "W", category: "Whole", quantity: 1, price: 5000, lineTotal: 5000 },
    ], new Date("2026-01-02T08:00:00Z"));
    await seedExpense(new Date("2026-01-01T10:00:00Z"), 200);
    await seedExpense(new Date("2026-01-02T10:00:00Z"), 800);

    const result = await getBodegaProfitReport({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(result.totalRevenue).toBe(5000);
    expect(result.totalExpenses).toBe(1000);
    expect(result.netProfit).toBe(4000);
    expect(result.daily.map((d) => d.date)).toEqual([
      "2026-01-01",
      "2026-01-02",
    ]);
    expect(result.daily[1]?.profit).toBe(4000 - 800);
  });

  it("collects an expense-only day (no revenue) too", async () => {
    await seedExpense(new Date("2026-01-05T10:00:00Z"), 500);
    const result = await getBodegaProfitReport({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(result.totalExpenses).toBe(500);
    expect(result.totalRevenue).toBe(0);
    expect(result.netProfit).toBe(-500);
  });
});

describe("getProductsProfitReport", () => {
  it("returns an empty report for invalid dates", async () => {
    const result = await getProductsProfitReport({
      startDate: "bad",
      endDate: "2026-01-01",
    });
    expect(result.rows).toHaveLength(0);
  });

  it("joins each row with the current product cost and computes margins", async () => {
    const p = await seedProduct({ name: "Wing", cost: 500, price: 1000 });
    await seedSale("whole", [
      {
        productId: new Types.ObjectId(String(p._id)),
        productName: "Wing",
        category: "Bodega",
        quantity: 4,
        price: 1000,
        lineTotal: 4000,
      },
    ], new Date("2026-01-15T08:00:00Z"));

    const report = await getProductsProfitReport({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(report.rows).toHaveLength(1);
    const row = report.rows[0];
    expect(row?.productName).toBe("Wing");
    expect(row?.unitCost).toBe(500);
    expect(row?.revenue).toBe(4000);
    expect(row?.costOfGoods).toBe(2000);
    expect(row?.profit).toBe(2000);
    expect(row?.marginPercent).toBeCloseTo(50);
    expect(report.totalRevenue).toBe(4000);
    expect(report.netProfit).toBe(2000);
    expect(report.marginPercent).toBeCloseTo(50);
  });

  it("excludes bodega-source sales", async () => {
    await seedSale("bodega", [
      { productName: "B", category: "Bodega", quantity: 1, price: 1000, lineTotal: 1000 },
    ], new Date("2026-01-15T08:00:00Z"));
    const report = await getProductsProfitReport({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(report.rows).toHaveLength(0);
  });
});

describe("getIncomeStatement", () => {
  it("returns an empty statement for invalid dates", async () => {
    const result = await getIncomeStatement({
      startDate: "bad",
      endDate: "2026-01-01",
    });
    expect(result.grossSales).toBe(0);
  });

  it("computes gross profit using line cost when available", async () => {
    await seedSale("whole", [
      {
        productName: "X",
        category: "C",
        quantity: 2,
        price: 1000,
        lineTotal: 2000,
        lineCost: 1100,
      },
    ], new Date("2026-01-15T08:00:00Z"));
    await seedExpense(new Date("2026-01-20T10:00:00Z"), 300);

    const result = await getIncomeStatement({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(result.grossSales).toBe(2000);
    expect(result.costOfSales).toBe(1100);
    expect(result.grossProfit).toBe(900);
    expect(result.operatingExpenses).toBe(300);
    expect(result.netIncome).toBe(600);
    expect(result.marginPercent).toBeCloseTo(30);
  });

  it("falls back to current product cost when lineCost is missing", async () => {
    const product = await seedProduct({ name: "Y", cost: 250, price: 1000 });
    await seedSale("whole", [
      {
        productId: new Types.ObjectId(String(product._id)),
        productName: "Y",
        category: "C",
        quantity: 4,
        price: 1000,
        lineTotal: 4000,
        lineCost: 0,
      },
    ], new Date("2026-01-15T08:00:00Z"));
    const result = await getIncomeStatement({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(result.costOfSales).toBe(1000);
  });
});

describe("getComprehensiveIncomeStatement", () => {
  it("returns an empty report for invalid dates", async () => {
    const result = await getComprehensiveIncomeStatement({
      startDate: "bad",
      endDate: "2026-01-01",
    });
    expect(result.categories).toHaveLength(0);
    expect(result.weeks).toHaveLength(0);
  });

  it("builds category, expense, and weekly breakdowns", async () => {
    const productA = await seedProduct({ name: "A", category: "Cat-A", cost: 200, price: 1000 });
    const productB = await seedProduct({ name: "B", category: "Cat-B", cost: 100, price: 800 });
    // Use a Wednesday and a Thursday — both in the same Monday-anchored week.
    await seedSale("whole", [
      {
        productId: new Types.ObjectId(String(productA._id)),
        productName: "A",
        category: "Cat-A",
        quantity: 2,
        price: 1000,
        lineTotal: 2000,
        lineCost: 400,
      },
    ], new Date("2026-01-07T08:00:00Z"));
    await seedSale("whole", [
      {
        productId: new Types.ObjectId(String(productB._id)),
        productName: "B",
        category: "Cat-B",
        quantity: 1,
        price: 800,
        lineTotal: 800,
        lineCost: 100,
      },
    ], new Date("2026-01-08T08:00:00Z"));
    await seedExpense(new Date("2026-01-09T08:00:00Z"), 250, "Other");

    const result = await getComprehensiveIncomeStatement({
      startDate: "2026-01-01",
      endDate: "2026-01-14",
    });
    expect(result.grossSales).toBe(2800);
    expect(result.costOfSales).toBe(500);
    expect(result.grossProfit).toBe(2300);
    expect(result.operatingExpenses).toBe(250);
    expect(result.netIncome).toBe(2050);
    expect(result.categories.map((c) => c.category).sort()).toEqual([
      "Cat-A",
      "Cat-B",
    ]);
    expect(result.weeks.length).toBeGreaterThan(0);
    const occupied = result.weeks.find((w) => w.grossSales > 0);
    expect(occupied?.grossSales).toBe(2800);
    const otherBucket = result.expenses.find((e) => e.category === "Other");
    expect(otherBucket?.amount).toBe(250);
  });

  it("buckets uncategorized expenses separately when category is missing", async () => {
    // Insert directly via the underlying collection to bypass the schema's
    // default "Other" and produce a document with a null category.
    await ExpenseBodega.collection.insertOne({
      name: "leg",
      category: null,
      expenseDate: new Date("2026-01-05T08:00:00Z"),
      amount: 99,
      remarks: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const result = await getComprehensiveIncomeStatement({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    const uncategorized = result.expenses.find(
      (e) => e.category === "Uncategorized",
    );
    expect(uncategorized?.amount).toBe(99);
  });
});

describe("getPriceAnalystReport", () => {
  it("returns an empty report for invalid dates", async () => {
    const result = await getPriceAnalystReport({
      startDate: "bad",
      endDate: "2026-01-01",
    });
    expect(result.rows).toHaveLength(0);
  });

  it("computes margin, markup, and suggested price per product", async () => {
    const productA = await seedProduct({ name: "A", category: "Bodega", cost: 500, price: 1000 });
    const productB = await seedProduct({ name: "B", category: "Bodega", cost: 200, price: 400 });
    await seedSale("whole", [
      {
        productId: new Types.ObjectId(String(productA._id)),
        productName: "A",
        category: "Bodega",
        quantity: 2,
        price: 1000,
        lineTotal: 2000,
      },
    ], new Date("2026-01-15T08:00:00Z"));

    const result = await getPriceAnalystReport({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
      targetMarkupPercent: 50,
    });
    expect(result.targetMarkupPercent).toBe(50);
    expect(result.rows).toHaveLength(2);
    const rowA = result.rows.find((r) => r.productName === "A");
    expect(rowA?.cost).toBe(500);
    expect(rowA?.price).toBe(1000);
    expect(rowA?.margin).toBe(500);
    expect(rowA?.markupPercent).toBeCloseTo(100);
    expect(rowA?.suggestedPrice).toBe(750);
    expect(rowA?.quantitySold).toBe(2);
    expect(rowA?.revenue).toBe(2000);
    const rowB = result.rows.find((r) => r.productName === "B");
    expect(rowB?.quantitySold).toBe(0);
    expect(rowB?.suggestedPrice).toBe(300);
  });

  it("defaults targetMarkupPercent to 30 when not provided", async () => {
    await seedProduct({ name: "P", cost: 100, price: 200 });
    const result = await getPriceAnalystReport({
      startDate: "2026-01-01",
      endDate: "2026-01-31",
    });
    expect(result.targetMarkupPercent).toBe(30);
    expect(result.rows[0]?.suggestedPrice).toBe(130);
  });
});
