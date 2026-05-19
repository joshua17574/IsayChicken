"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { PRODUCT_UNITS } from "@/lib/constants";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializeRecipe } from "@/lib/serializers";
import Product from "@/models/Product";
import Recipe, { type RecipeDoc } from "@/models/Recipe";
import type { SerializedRecipe } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const ingredientSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Ingredient name is required"),
  quantity: z.coerce.number().min(0, "Quantity cannot be negative"),
  unit: z.enum(PRODUCT_UNITS).default("piece"),
  unitCost: moneyInputSchema.optional().default(0),
});

const recipeSchema = z.object({
  name: z.string().min(1, "Recipe name is required"),
  description: z.string().optional().default(""),
  outputProductId: z.string().optional().default(""),
  outputProductName: z.string().optional().default(""),
  outputUnit: z.enum(PRODUCT_UNITS).default("bag"),
  batchYield: z.coerce.number().min(0.0001, "Yield must be > 0"),
  ingredients: z.array(ingredientSchema).min(1, "Add at least one ingredient"),
  active: z.coerce.boolean().default(true),
  branchId: z.string().optional().default("main"),
});

export type RecipeFormInput = z.infer<typeof recipeSchema>;

export type RecipeListResult = {
  items: SerializedRecipe[];
  total: number;
};

export type RecipeMutationResult =
  | { ok: true; recipe: SerializedRecipe }
  | { ok: false; error: string };

export type RecipeDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

async function buildCostMap(
  recipes: RecipeDoc[],
): Promise<Map<string, number>> {
  const ids = new Set<string>();
  for (const recipe of recipes) {
    for (const ing of recipe.ingredients ?? []) {
      if (ing.productId) ids.add(String(ing.productId));
    }
  }
  if (ids.size === 0) return new Map();
  const products = await Product.find(
    { _id: { $in: Array.from(ids).map((id) => new Types.ObjectId(id)) } },
    { cost: 1 },
  ).lean();
  const map = new Map<string, number>();
  for (const product of products) {
    map.set(String(product._id), Number(product.cost ?? 0));
  }
  return map;
}

export async function listRecipes({
  search = "",
  activeOnly = false,
}: {
  search?: string;
  activeOnly?: boolean;
} = {}): Promise<RecipeListResult> {
  await requireUser(["admin", "manager", "kitchen"]);
  await dbConnect();
  const where: Record<string, unknown> = {};
  if (activeOnly) where.active = true;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.name = { $regex: escaped, $options: "i" };
  }
  const docs = (await Recipe.find(where)
    .sort({ active: -1, name: 1 })
    .lean()) as unknown as RecipeDoc[];
  const costMap = await buildCostMap(docs);
  return {
    items: docs.map((doc) => serializeRecipe(doc, costMap)),
    total: docs.length,
  };
}

export async function getRecipe(id: string): Promise<SerializedRecipe | null> {
  await requireUser(["admin", "manager", "kitchen"]);
  await dbConnect();
  const doc = (await Recipe.findById(id).lean()) as RecipeDoc | null;
  if (!doc) return null;
  const costMap = await buildCostMap([doc]);
  return serializeRecipe(doc, costMap);
}

function normalizeIngredients(input: RecipeFormInput["ingredients"]) {
  return input.map((entry) => ({
    productId:
      entry.productId && Types.ObjectId.isValid(entry.productId)
        ? new Types.ObjectId(entry.productId)
        : null,
    productName: entry.productName.trim(),
    quantity: entry.quantity,
    unit: entry.unit,
    unitCost: entry.unitCost ?? 0,
  }));
}

export async function createRecipe(
  input: RecipeFormInput,
): Promise<RecipeMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = recipeSchema.parse(input);
    await dbConnect();
    const doc = await Recipe.create({
      name: data.name.trim(),
      description: data.description,
      outputProductId:
        data.outputProductId && Types.ObjectId.isValid(data.outputProductId)
          ? new Types.ObjectId(data.outputProductId)
          : null,
      outputProductName: data.outputProductName.trim(),
      outputUnit: data.outputUnit,
      batchYield: data.batchYield,
      ingredients: normalizeIngredients(data.ingredients),
      active: data.active,
      branchId: data.branchId || "main",
    });
    const costMap = await buildCostMap([doc.toObject() as RecipeDoc]);
    revalidatePath("/recipes");
    return {
      ok: true,
      recipe: serializeRecipe(doc.toObject() as RecipeDoc, costMap),
    };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to create recipe"),
    };
  }
}

export async function updateRecipe(
  id: string,
  input: RecipeFormInput,
): Promise<RecipeMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = recipeSchema.parse(input);
    await dbConnect();
    const doc = await Recipe.findByIdAndUpdate(
      id,
      {
        name: data.name.trim(),
        description: data.description,
        outputProductId:
          data.outputProductId && Types.ObjectId.isValid(data.outputProductId)
            ? new Types.ObjectId(data.outputProductId)
            : null,
        outputProductName: data.outputProductName.trim(),
        outputUnit: data.outputUnit,
        batchYield: data.batchYield,
        ingredients: normalizeIngredients(data.ingredients),
        active: data.active,
        branchId: data.branchId || "main",
      },
      { new: true },
    );
    if (!doc) return { ok: false, error: "Recipe not found" };
    const costMap = await buildCostMap([doc.toObject() as RecipeDoc]);
    revalidatePath("/recipes");
    return {
      ok: true,
      recipe: serializeRecipe(doc.toObject() as RecipeDoc, costMap),
    };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to update recipe"),
    };
  }
}

export async function deleteRecipe(id: string): Promise<RecipeDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    await Recipe.findByIdAndDelete(id);
    revalidatePath("/recipes");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to delete recipe"),
    };
  }
}
