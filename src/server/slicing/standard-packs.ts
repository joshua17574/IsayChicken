"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeStandardPack } from "@/lib/serializers";
import StandardPack from "@/models/StandardPack";
import {
  mutationErrorMessage,
  resolveProduct,
} from "@/server/slicing/shared";
import type { SerializedStandardPack } from "@/types";

const packSchema = z.object({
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

function buildPackFilter(
  filter: StandardPackFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  if (filter.chickenSizeType) {
    where.chickenSizeType = filter.chickenSizeType;
  }
  return where;
}

export async function listStandardPacksPaged({
  chickenSizeType = "",
  page = 1,
  limit = 50,
}: StandardPackFilter & {
  page?: number;
  limit?: number;
}): Promise<StandardPackListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildPackFilter({ chickenSizeType });
  const total = await StandardPack.countDocuments(where);
  const docs = await StandardPack.find(where)
    .sort({ wholeChickenName: 1, productName: 1, createdAt: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeStandardPack(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export type StandardPackOption = {
  id: string;
  wholeChickenId: string;
  wholeChickenName: string;
  productId: string;
  productName: string;
  standardPacking: number;
  standardSlice: number;
  chickenSizeType: string;
};

/**
 * Lightweight option list of every standard pack, used by the multi-row
 * Add Slicing form to populate its picker. Not paged — the picker shows the
 * entire catalog at once.
 */
export async function listStandardPackOptions(): Promise<StandardPackOption[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const docs = await StandardPack.find({})
    .sort({ wholeChickenName: 1, productName: 1, chickenSizeType: 1 })
    .lean();
  return docs.map((doc) => {
    const pack = serializeStandardPack(doc as never);
    return {
      id: pack.id,
      wholeChickenId: pack.wholeChickenId ?? "",
      wholeChickenName: pack.wholeChickenName,
      productId: pack.productId ?? "",
      productName: pack.productName,
      standardPacking: pack.standardPacking,
      standardSlice: pack.standardSlice,
      chickenSizeType: pack.chickenSizeType,
    };
  });
}

export async function listStandardPackSizeTypes(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const sizes = await StandardPack.distinct("chickenSizeType");
  return sizes
    .map((value) => String(value))
    .filter((value) => value.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function getStandardPack(
  id: string,
): Promise<SerializedStandardPack | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await StandardPack.findById(id).lean();
  return doc ? serializeStandardPack(doc as never) : null;
}

export async function createStandardPack(
  input: StandardPackFormInput,
): Promise<StandardPackMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = packSchema.parse(input);
    await dbConnect();
    const whole = await resolveProduct({
      id: data.wholeChickenId,
      name: data.wholeChickenName,
    });
    const product = await resolveProduct({
      id: data.productId,
      name: data.productName,
    });
    const doc = await StandardPack.create({
      wholeChicken: whole.id,
      wholeChickenName: whole.name,
      product: product.id,
      productName: product.name,
      standardPacking: data.standardPacking,
      standardSlice: data.standardSlice,
      chickenSizeType: data.chickenSizeType.trim() || "-",
    });
    revalidatePath("/slicing/standard-packs");
    return { ok: true, pack: serializeStandardPack(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create standard pack") };
  }
}

export async function updateStandardPack(
  id: string,
  input: StandardPackFormInput,
): Promise<StandardPackMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = packSchema.parse(input);
    await dbConnect();
    const existing = await StandardPack.findById(id);
    if (!existing) return { ok: false, error: "Standard pack not found" };
    const whole = await resolveProduct({
      id: data.wholeChickenId,
      name: data.wholeChickenName,
    });
    const product = await resolveProduct({
      id: data.productId,
      name: data.productName,
    });
    existing.wholeChicken = whole.id;
    existing.wholeChickenName = whole.name;
    existing.product = product.id;
    existing.productName = product.name;
    existing.standardPacking = data.standardPacking;
    existing.standardSlice = data.standardSlice;
    existing.chickenSizeType = data.chickenSizeType.trim() || "-";
    await existing.save();
    revalidatePath("/slicing/standard-packs");
    return { ok: true, pack: serializeStandardPack(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update standard pack") };
  }
}

export async function deleteStandardPack(
  id: string,
): Promise<StandardPackDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    await StandardPack.findByIdAndDelete(id);
    revalidatePath("/slicing/standard-packs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete standard pack") };
  }
}
