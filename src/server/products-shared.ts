import { z } from "zod";

import {
  PRODUCT_TYPES,
  PRODUCT_UNITS,
  type ProductType,
} from "@/lib/constants";
import { moneySchema } from "@/lib/money";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  type ActionResult,
  actionError,
} from "@/server/action-result";
import type { SerializedProduct } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const booleanLike = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || v === "true" || v === "on");

export const productSchema = z.object({
  name: z.string().min(1, "Name is required"),
  productCode: z.string().optional().default(""),
  category: z.string().min(1, "Category is required"),
  productType: z.enum(PRODUCT_TYPES).optional().default("finished"),
  unit: z.enum(PRODUCT_UNITS).optional().default("piece"),
  isRawMaterial: booleanLike.optional().default(false),
  isFinishedGood: booleanLike.optional().default(true),
  price: moneyInputSchema,
  cost: moneyInputSchema.default(0),
  stock: z.coerce.number().min(0).default(0),
  lowStockAlert: z.coerce.number().min(0).default(10),
  imageUrl: z.string().optional().default(""),
  available: booleanLike.optional().default(true),
  description: z.string().optional().default(""),
});

export type ProductFormInput = z.input<typeof productSchema>;

export type ProductListResult = {
  items: SerializedProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ProductMutationResult =
  | { ok: true; product: SerializedProduct }
  | { ok: false; error: string };

export type ProductDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

export type ProductStockMutationResult = ActionResult<SerializedProduct>;

export function inferFlagsForType(productType: ProductType): {
  isRawMaterial: boolean;
  isFinishedGood: boolean;
} {
  if (productType === "raw") return { isRawMaterial: true, isFinishedGood: false };
  if (productType === "finished") return { isRawMaterial: false, isFinishedGood: true };
  return { isRawMaterial: false, isFinishedGood: false };
}

export function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export async function rateLimitInventoryMutation(
  userId: string | null | undefined,
  scope: string,
  limit = 30,
): Promise<ActionResult<never> | null> {
  const result = await checkRateLimit({
    key: rateLimitKey(scope, userId),
    limit,
    windowMs: 60_000,
  });
  if (result.allowed) return null;
  return actionError("Too many requests. Please wait and try again.");
}
