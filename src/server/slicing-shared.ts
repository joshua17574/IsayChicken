import { Types } from "mongoose";
import { z } from "zod";

import { PRODUCT_UNITS } from "@/lib/constants";
import { moneySchema } from "@/lib/money";
import Product from "@/models/Product";
import type {
  SerializedSliceDailySummary,
  SerializedSliceRecord,
  SerializedStandardPack,
} from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const outputSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Output product is required"),
  quantityProduced: z.coerce.number().min(0).default(0),
  unit: z.enum(PRODUCT_UNITS).optional().default("piece"),
});

export const sliceSchema = z.object({
  productionNumber: z.string().optional().default(""),
  mainProductId: z.string().optional().default(""),
  mainProductName: z.string().min(1, "Main product is required"),
  slicedProductId: z.string().optional().default(""),
  slicedProductName: z.string().min(1, "Sliced product is required"),
  quantityToSlice: z.coerce.number().min(0).default(0),
  actualSlicedPcs: z.coerce.number().min(0).default(0),
  standardPacking: z.coerce.number().min(0).default(0),
  actualPacks: z.coerce.number().min(0).default(0),
  variance: z.coerce.number().default(0),
  kilos: z.coerce.number().min(0).default(0),
  bags: z.coerce.number().min(0).default(0),
  butal: z.coerce.number().min(0).default(0),
  marinadeCost: moneyInputSchema.default(0),
  packagingCost: moneyInputSchema.default(0),
  laborCost: moneyInputSchema.default(0),
  otherCost: moneyInputSchema.default(0),
  outputs: z.array(outputSchema).optional().default([]),
  slicingDate: z.string().min(1, "Slicing date is required"),
});

export type SliceRecordFormInput = z.input<typeof sliceSchema>;

export type SliceRecordFilter = {
  startDate?: string;
  endDate?: string;
  slicedProductId?: string;
};

export type SliceRecordListResult = {
  items: SerializedSliceRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type SliceRecordTotals = {
  count: number;
  quantityToSlice: number;
  actualSlicedPcs: number;
  actualPacks: number;
  variance: number;
  kilos: number;
  bags: number;
};

export type SliceRecordMutationResult =
  | { ok: true; record: SerializedSliceRecord }
  | { ok: false; error: string };

export type SliceRecordDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

export const packSchema = z.object({
  wholeChickenId: z.string().optional().default(""),
  wholeChickenName: z.string().min(1, "Whole chicken is required"),
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Product is required"),
  standardPacking: z.coerce.number().min(0).default(0),
  standardSlice: z.coerce.number().min(0).default(0),
  chickenSizeType: z.string().min(1).default("-"),
});

export type StandardPackFormInput = z.infer<typeof packSchema>;

export type StandardPackFilter = {
  chickenSizeType?: string;
};

export type StandardPackListResult = {
  items: SerializedStandardPack[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type StandardPackMutationResult =
  | { ok: true; pack: SerializedStandardPack }
  | { ok: false; error: string };

export type StandardPackDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

export type {
  SerializedSliceDailySummary,
  SerializedSliceRecord,
  SerializedStandardPack,
};

export function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function buildSliceFilter(
  filter: SliceRecordFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange: Record<string, Date> = {};
  if (filter.startDate) {
    const from = new Date(`${filter.startDate}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) dateRange.$gte = from;
  }
  if (filter.endDate) {
    const to = new Date(`${filter.endDate}T23:59:59.999Z`);
    if (!Number.isNaN(to.getTime())) dateRange.$lte = to;
  }
  if (Object.keys(dateRange).length > 0) where.slicingDate = dateRange;
  if (filter.slicedProductId && Types.ObjectId.isValid(filter.slicedProductId)) {
    where.slicedProduct = new Types.ObjectId(filter.slicedProductId);
  }
  return where;
}

export function buildPackFilter(
  filter: StandardPackFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  if (filter.chickenSizeType) {
    where.chickenSizeType = filter.chickenSizeType;
  }
  return where;
}

export async function resolveProduct(input: {
  id?: string;
  name: string;
}): Promise<{ id: Types.ObjectId | null; name: string }> {
  if (input.id && Types.ObjectId.isValid(input.id)) {
    const doc = await Product.findById(input.id).lean();
    if (doc) {
      return {
        id: new Types.ObjectId(input.id),
        name: doc.name,
      };
    }
  }
  const name = input.name.trim();
  if (!name) throw new Error("Product is required");
  return { id: null, name };
}
