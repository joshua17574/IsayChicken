/**
 * Tests for `src/server/productionRuns.ts` — recipe-driven cost-of-production
 * captures.
 */
import { Types } from "mongoose";
import { beforeEach, describe, expect, it } from "vitest";

import "./_helpers/mocks";
import { resetServerActionMocks } from "./_helpers/mocks";
import { setupMongoMemory } from "./_helpers/mongo-memory";

import {
  buildProductionRunDraft,
  createProductionRun,
  deleteProductionRun,
  getProductionRun,
  listProductionRuns,
} from "@/server/productionRuns";
import Product from "@/models/Product";
import ProductionRun from "@/models/ProductionRun";
import Recipe from "@/models/Recipe";

setupMongoMemory();

beforeEach(() => resetServerActionMocks());

async function seedProduct(
  overrides: Partial<{ name: string; cost: number; stock: number }> = {},
) {
  return Product.create({
    name: overrides.name ?? "Ingredient",
    category: "Raw",
    productType: "raw",
    unit: "kilo",
    price: 0,
    cost: overrides.cost ?? 1000,
    stock: overrides.stock ?? 10,
    lowStockAlert: 0,
    branchId: "main",
    available: true,
  });
}

async function seedRecipe(
  overrides: Partial<{
    name: string;
    outputProductName: string;
    batchYield: number;
    ingredients: Array<{
      productId?: Types.ObjectId | string | null;
      productName: string;
      quantity: number;
      unit?: "piece" | "kilo" | "pack" | "bag";
    }>;
  }> = {},
) {
  return Recipe.create({
    name: overrides.name ?? "Test Recipe",
    description: "",
    outputProductId: null,
    outputProductName: overrides.outputProductName ?? "Output",
    outputUnit: "bag",
    batchYield: overrides.batchYield ?? 4,
    ingredients: overrides.ingredients ?? [
      {
        productId: null,
        productName: "Sugar",
        quantity: 1,
        unit: "kilo",
      },
    ],
    active: true,
    branchId: "main",
  });
}

type IngredientInput = {
  productId: string;
  productName: string;
  quantity: number;
  unit: "piece" | "kilo" | "pack" | "bag";
  unitCost: number;
  totalCost: number;
};

function defaultRunInput(overrides: Partial<{
  recipeName: string;
  batches: number;
  yieldQuantity: number;
  ingredients: IngredientInput[];
  totalCost: number;
  costPerOutputUnit: number;
  runDate: string;
}> = {}) {
  return {
    runNumber: "",
    recipeId: "",
    recipeName: overrides.recipeName ?? "Test Recipe",
    outputProductId: "",
    outputProductName: "Output",
    outputUnit: "bag" as const,
    batches: overrides.batches ?? 1,
    yieldQuantity: overrides.yieldQuantity ?? 4,
    ingredients: overrides.ingredients ?? [
      {
        productId: "",
        productName: "Sugar",
        quantity: 1,
        unit: "kilo" as const,
        unitCost: 1000,
        totalCost: 1000,
      },
    ],
    totalCost: overrides.totalCost ?? 1000,
    costPerOutputUnit: overrides.costPerOutputUnit ?? 250,
    runDate: overrides.runDate ?? "2026-05-01",
    notes: "",
    branchId: "main",
  };
}

describe("listProductionRuns", () => {
  it("filters by recipe-name search and date range", async () => {
    await ProductionRun.create([
      {
        runNumber: "R1",
        recipeName: "Lechon Marinade",
        outputProductName: "Marinade",
        outputUnit: "bag",
        batches: 1,
        yieldQuantity: 16,
        ingredients: [],
        totalCost: 100,
        costPerOutputUnit: 6,
        runDate: new Date("2026-01-15"),
        branchId: "main",
      },
      {
        runNumber: "R2",
        recipeName: "Chicken Stock",
        outputProductName: "Stock",
        outputUnit: "kilo",
        batches: 1,
        yieldQuantity: 5,
        ingredients: [],
        totalCost: 50,
        costPerOutputUnit: 10,
        runDate: new Date("2026-02-15"),
        branchId: "main",
      },
    ]);

    const all = await listProductionRuns();
    expect(all.total).toBe(2);
    expect(all.totalCost).toBe(150);
    expect(all.totalYield).toBe(21);

    const filtered = await listProductionRuns({ search: "marinade" });
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]?.recipeName).toBe("Lechon Marinade");

    const ranged = await listProductionRuns({
      startDate: "2026-02-01",
      endDate: "2026-02-28",
    });
    expect(ranged.total).toBe(1);
    expect(ranged.items[0]?.recipeName).toBe("Chicken Stock");
  });

  it("escapes special characters in the search pattern", async () => {
    await ProductionRun.create({
      runNumber: "R-A",
      recipeName: "Recipe (Special)",
      outputProductName: "X",
      outputUnit: "bag",
      batches: 1,
      yieldQuantity: 1,
      ingredients: [],
      totalCost: 0,
      costPerOutputUnit: 0,
      runDate: new Date("2026-01-01"),
      branchId: "main",
    });
    const result = await listProductionRuns({ search: "(Special)" });
    expect(result.total).toBe(1);
  });
});

describe("getProductionRun", () => {
  it("returns the document or null", async () => {
    const doc = await ProductionRun.create({
      runNumber: "R",
      recipeName: "X",
      outputProductName: "X",
      outputUnit: "bag",
      batches: 1,
      yieldQuantity: 0,
      ingredients: [],
      totalCost: 0,
      costPerOutputUnit: 0,
      runDate: new Date(),
      branchId: "main",
    });
    const found = await getProductionRun(String(doc._id));
    expect(found?.recipeName).toBe("X");
    expect(await getProductionRun(new Types.ObjectId().toString())).toBeNull();
  });
});

describe("buildProductionRunDraft", () => {
  it("uses live product costs and computes per-output unit cost", async () => {
    const ingredient = await seedProduct({ name: "Salt", cost: 800, stock: 100 });
    const recipe = await seedRecipe({
      name: "Stock",
      batchYield: 4,
      ingredients: [
        {
          productId: ingredient._id,
          productName: ingredient.name,
          quantity: 2,
          unit: "kilo",
        },
      ],
    });
    const result = await buildProductionRunDraft(String(recipe._id), 3);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.draft.recipeId).toBe(String(recipe._id));
    expect(result.draft.batches).toBe(3);
    expect(result.draft.yieldQuantity).toBe(12);
    expect(result.draft.ingredients[0]?.quantity).toBe(6);
    expect(result.draft.ingredients[0]?.unitCost).toBe(800);
    expect(result.draft.ingredients[0]?.totalCost).toBe(4800);
    expect(result.draft.totalCost).toBe(4800);
    expect(result.draft.costPerOutputUnit).toBe(400);
  });

  it("clamps batches below 1 up to 1", async () => {
    const recipe = await seedRecipe();
    const result = await buildProductionRunDraft(String(recipe._id), 0);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.draft.batches).toBe(1);
  });

  it("returns an error for unknown recipes", async () => {
    const result = await buildProductionRunDraft(
      new Types.ObjectId().toString(),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Recipe not found/);
  });
});

describe("createProductionRun", () => {
  it("persists the run with normalized ingredients", async () => {
    const product = await seedProduct({ name: "Salt", cost: 500 });
    const result = await createProductionRun(
      defaultRunInput({
        ingredients: [
          {
            productId: String(product._id),
            productName: "Salt",
            quantity: 2,
            unit: "kilo",
            unitCost: 500,
            totalCost: 1000,
          },
        ],
        totalCost: 1000,
        costPerOutputUnit: 250,
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.run.totalCost).toBe(1000);
    expect(result.run.costPerOutputUnit).toBe(250);
    expect(result.run.ingredients[0]?.productName).toBe("Salt");
  });

  it("rejects invalid input", async () => {
    const result = await createProductionRun(
      defaultRunInput({ batches: 0 }),
    );
    expect(result.ok).toBe(false);
  });
});

describe("deleteProductionRun", () => {
  it("deletes the run, and is idempotent", async () => {
    const created = await createProductionRun(defaultRunInput());
    if (!created.ok) throw new Error(created.error);
    const del = await deleteProductionRun(created.run.id);
    expect(del.ok).toBe(true);
    expect(await ProductionRun.findById(created.run.id)).toBeNull();

    const missing = await deleteProductionRun(
      new Types.ObjectId().toString(),
    );
    expect(missing.ok).toBe(true);
  });
});
