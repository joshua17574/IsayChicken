import { asMoney } from "@/lib/money";
import type {
  ProductionRunDoc,
  ProductionRunIngredientDoc,
} from "@/models/ProductionRun";
import type { RecipeDoc, RecipeIngredientDoc } from "@/models/Recipe";
import type {
  SerializedProductionRun,
  SerializedProductionRunIngredient,
  SerializedRecipe,
  SerializedRecipeIngredient,
} from "@/types";

import { id } from "./common";

function serializeRecipeIngredient(
  ingredient: RecipeIngredientDoc,
): SerializedRecipeIngredient {
  return {
    productId: ingredient.productId ? id(ingredient.productId) : null,
    productName: ingredient.productName,
    quantity: ingredient.quantity ?? 0,
    unit: ingredient.unit ?? "piece",
    unitCost: asMoney(ingredient.unitCost ?? 0),
  };
}

export function serializeRecipe(
  doc: RecipeDoc,
  costMap?: Map<string, number>,
): SerializedRecipe {
  const ingredients = (doc.ingredients ?? []).map(serializeRecipeIngredient);
  let totalBatchCost = 0;
  if (costMap) {
    for (const ingredient of ingredients) {
      const unitCost = ingredient.productId
        ? (costMap.get(ingredient.productId) ?? 0)
        : ingredient.unitCost;
      totalBatchCost += unitCost * (ingredient.quantity ?? 0);
    }
  }
  const yieldQuantity = doc.batchYield ?? 0;
  const costPerOutputUnit =
    yieldQuantity > 0 ? totalBatchCost / yieldQuantity : 0;
  return {
    id: id(doc._id),
    name: doc.name,
    description: doc.description ?? "",
    outputProductId: doc.outputProductId ? id(doc.outputProductId) : null,
    outputProductName: doc.outputProductName ?? "",
    outputUnit: doc.outputUnit ?? "bag",
    batchYield: yieldQuantity,
    ingredients,
    active: doc.active ?? true,
    branchId: doc.branchId ?? "main",
    totalBatchCost: asMoney(Math.round(totalBatchCost)),
    costPerOutputUnit: asMoney(Math.round(costPerOutputUnit)),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

function serializeProductionRunIngredient(
  ingredient: ProductionRunIngredientDoc,
): SerializedProductionRunIngredient {
  return {
    productId: ingredient.productId ? id(ingredient.productId) : null,
    productName: ingredient.productName,
    quantity: ingredient.quantity ?? 0,
    unit: ingredient.unit ?? "piece",
    unitCost: asMoney(ingredient.unitCost ?? 0),
    totalCost: asMoney(ingredient.totalCost ?? 0),
  };
}

export function serializeProductionRun(
  doc: ProductionRunDoc,
): SerializedProductionRun {
  return {
    id: id(doc._id),
    runNumber: doc.runNumber ?? "",
    recipeId: doc.recipeId ? id(doc.recipeId) : null,
    recipeName: doc.recipeName,
    outputProductId: doc.outputProductId ? id(doc.outputProductId) : null,
    outputProductName: doc.outputProductName ?? "",
    outputUnit: doc.outputUnit ?? "bag",
    batches: doc.batches ?? 1,
    yieldQuantity: doc.yieldQuantity ?? 0,
    ingredients: (doc.ingredients ?? []).map(serializeProductionRunIngredient),
    totalCost: asMoney(doc.totalCost ?? 0),
    costPerOutputUnit: asMoney(doc.costPerOutputUnit ?? 0),
    runDate: doc.runDate.toISOString(),
    cashierId: doc.cashierId ? id(doc.cashierId) : null,
    cashierName: doc.cashierName ?? "",
    branchId: doc.branchId ?? "main",
    notes: doc.notes ?? "",
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}
