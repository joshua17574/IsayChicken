"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { PRODUCT_UNITS } from "@/lib/constants";
import { toUtcDateRange } from "@/lib/date-range";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializeProductionRun } from "@/lib/serializers";
import ProductionRun, {
  type ProductionRunDoc,
} from "@/models/ProductionRun";
import Product from "@/models/Product";
import Recipe, { type RecipeDoc } from "@/models/Recipe";
import type { SerializedProductionRun } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const productionRunIngredientSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1),
  quantity: z.coerce.number().min(0),
  unit: z.enum(PRODUCT_UNITS).default("piece"),
  unitCost: moneyInputSchema,
  totalCost: moneyInputSchema,
});

const productionRunSchema = z.object({
  runNumber: z.string().optional().default(""),
  recipeId: z.string().optional().default(""),
  recipeName: z.string().min(1, "Recipe name is required"),
  outputProductId: z.string().optional().default(""),
  outputProductName: z.string().optional().default(""),
  outputUnit: z.enum(PRODUCT_UNITS).default("bag"),
  batches: z.coerce.number().min(0.0001),
  yieldQuantity: z.coerce.number().min(0),
  ingredients: z.array(productionRunIngredientSchema).min(1),
  totalCost: moneyInputSchema,
  costPerOutputUnit: moneyInputSchema,
  runDate: z.string().min(1, "Date is required"),
  notes: z.string().optional().default(""),
  branchId: z.string().optional().default("main"),
});

export type ProductionRunFormInput = z.infer<typeof productionRunSchema>;

export type ProductionRunListResult = {
  items: SerializedProductionRun[];
  total: number;
  totalCost: number;
  totalYield: number;
};

export type ProductionRunMutationResult =
  | { ok: true; run: SerializedProductionRun }
  | { ok: false; error: string };

export type ProductionRunDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function parseDateRange(
  start?: string,
  end?: string,
): Record<string, Date> | null {
  if (!start && !end) return null;
  const startDate = start || "1970-01-01";
  const endDate = end || "9999-12-31";
  try {
    return toUtcDateRange(startDate, endDate);
  } catch {
    return null;
  }
}

export async function listProductionRuns({
  search = "",
  startDate = "",
  endDate = "",
}: {
  search?: string;
  startDate?: string;
  endDate?: string;
} = {}): Promise<ProductionRunListResult> {
  await requireUser(["admin", "manager", "kitchen"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const where: Record<string, unknown> = { branchId };
  const range = parseDateRange(startDate, endDate);
  if (range) where.runDate = range;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.recipeName = { $regex: escaped, $options: "i" };
  }
  const docs = (await ProductionRun.find(where)
    .sort({ runDate: -1, createdAt: -1 })
    .lean()) as unknown as ProductionRunDoc[];
  const items = docs.map((doc) => serializeProductionRun(doc));
  const totalCost = items.reduce((sum, row) => sum + row.totalCost, 0);
  const totalYield = items.reduce((sum, row) => sum + row.yieldQuantity, 0);
  return { items, total: items.length, totalCost, totalYield };
}

export async function getProductionRun(
  id: string,
): Promise<SerializedProductionRun | null> {
  await requireUser(["admin", "manager", "kitchen"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = (await ProductionRun.findOne({ _id: id, branchId }).lean()) as ProductionRunDoc | null;
  return doc ? serializeProductionRun(doc) : null;
}

// Builds a fresh production-run input from a Recipe using the current
// ingredient costs. The caller can adjust quantities/batches before saving.
export async function buildProductionRunDraft(
  recipeId: string,
  batches = 1,
): Promise<{
  ok: true;
  draft: ProductionRunFormInput;
} | {
  ok: false;
  error: string;
}> {
  try {
    await requireUser(["admin", "manager", "kitchen"]);
    await dbConnect();
    const recipe = (await Recipe.findById(recipeId).lean()) as RecipeDoc | null;
    if (!recipe) return { ok: false, error: "Recipe not found" };
    const ingredientIds = (recipe.ingredients ?? [])
      .map((ing) => ing.productId)
      .filter((id): id is Types.ObjectId | string => Boolean(id));
    const products = ingredientIds.length
      ? ((await Product.find(
          {
            _id: {
              $in: ingredientIds.map((id) => new Types.ObjectId(String(id))),
            },
          },
          { cost: 1 },
        ).lean()) as unknown as Array<{ _id: Types.ObjectId; cost: number }>)
      : [];
    const costMap = new Map<string, number>();
    for (const product of products) {
      costMap.set(String(product._id), Number(product.cost ?? 0));
    }
    const safeBatches = batches > 0 ? batches : 1;
    let totalCost = 0;
    const ingredients = (recipe.ingredients ?? []).map((ing) => {
      const unitCost = ing.productId
        ? costMap.get(String(ing.productId)) ?? 0
        : 0;
      const quantity = (ing.quantity ?? 0) * safeBatches;
      const lineTotal = Math.round(unitCost * quantity);
      totalCost += lineTotal;
      return {
        productId: ing.productId ? String(ing.productId) : "",
        productName: ing.productName,
        quantity,
        unit: ing.unit,
        unitCost,
        totalCost: lineTotal,
      };
    });
    const yieldQuantity = (recipe.batchYield ?? 0) * safeBatches;
    const costPerOutputUnit =
      yieldQuantity > 0 ? Math.round(totalCost / yieldQuantity) : 0;
    return {
      ok: true,
      draft: {
        runNumber: "",
        recipeId: String(recipe._id),
        recipeName: recipe.name,
        outputProductId: recipe.outputProductId
          ? String(recipe.outputProductId)
          : "",
        outputProductName: recipe.outputProductName ?? "",
        outputUnit: recipe.outputUnit ?? "bag",
        batches: safeBatches,
        yieldQuantity,
        ingredients,
        totalCost,
        costPerOutputUnit,
        runDate: new Date().toISOString().slice(0, 10),
        notes: "",
        branchId: recipe.branchId ?? "main",
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to build production run draft"),
    };
  }
}

function normalizeIngredients(input: ProductionRunFormInput["ingredients"]) {
  return input.map((entry) => ({
    productId:
      entry.productId && Types.ObjectId.isValid(entry.productId)
        ? new Types.ObjectId(entry.productId)
        : null,
    productName: entry.productName.trim(),
    quantity: entry.quantity,
    unit: entry.unit,
    unitCost: entry.unitCost,
    totalCost: entry.totalCost,
  }));
}

export async function createProductionRun(
  input: ProductionRunFormInput,
): Promise<ProductionRunMutationResult> {
  try {
    const user = await requireUser(["admin", "manager", "kitchen"]);
    const data = productionRunSchema.parse(input);
    await dbConnect();
    const doc = await ProductionRun.create({
      runNumber: data.runNumber.trim(),
      recipeId:
        data.recipeId && Types.ObjectId.isValid(data.recipeId)
          ? new Types.ObjectId(data.recipeId)
          : null,
      recipeName: data.recipeName.trim(),
      outputProductId:
        data.outputProductId && Types.ObjectId.isValid(data.outputProductId)
          ? new Types.ObjectId(data.outputProductId)
          : null,
      outputProductName: data.outputProductName.trim(),
      outputUnit: data.outputUnit,
      batches: data.batches,
      yieldQuantity: data.yieldQuantity,
      ingredients: normalizeIngredients(data.ingredients),
      totalCost: data.totalCost,
      costPerOutputUnit: data.costPerOutputUnit,
      runDate: new Date(`${data.runDate}T00:00:00.000Z`),
      cashierId: user.id ? new Types.ObjectId(user.id) : null,
      cashierName: user.name ?? "",
      branchId: data.branchId || "main",
      notes: data.notes,
    });
    revalidatePath("/production");
    revalidatePath("/recipes");
    return {
      ok: true,
      run: serializeProductionRun(doc.toObject() as ProductionRunDoc),
    };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to record production run"),
    };
  }
}

export async function deleteProductionRun(
  id: string,
): Promise<ProductionRunDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const branchId = await getActiveBranchId();
    await ProductionRun.findOneAndDelete({ _id: id, branchId });
    revalidatePath("/production");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to delete production run"),
    };
  }
}
