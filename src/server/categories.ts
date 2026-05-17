"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeCategory } from "@/lib/serializers";
import Category from "@/models/Category";
import Product from "@/models/Product";
import type { SerializedCategory } from "@/types";

const schema = z.object({
  name: z.string().min(1),
  description: z.string().optional().default(""),
  active: z.boolean().optional().default(true),
});

export type CategoryFormInput = z.infer<typeof schema>;

export type CategoryListResult = {
  items: SerializedCategory[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type CategoryMutationResult =
  | { ok: true; category: SerializedCategory }
  | { ok: false; error: string };

export type CategoryDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export async function listCategories(): Promise<SerializedCategory[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const docs = await Category.find().sort({ name: 1 }).lean();
  return docs.map((d) => serializeCategory(d as never));
}

export async function listCategoriesPaged({
  name = "",
  page = 1,
  limit = 10,
}: {
  name?: string;
  page?: number;
  limit?: number;
}): Promise<CategoryListResult> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 10));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const filter = name ? { name } : {};
  const total = await Category.countDocuments(filter);
  const docs = await Category.find(filter)
    .sort({ name: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeCategory(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function listCategoryNames(): Promise<string[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const docs = await Category.find({}, { name: 1 }).sort({ name: 1 }).lean();
  return docs.map((d) => String((d as { name: string }).name));
}

export async function getCategory(
  id: string,
): Promise<SerializedCategory | null> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const doc = await Category.findById(id).lean();
  return doc ? serializeCategory(doc as never) : null;
}

export async function createCategory(
  input: CategoryFormInput,
): Promise<CategoryMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const doc = await Category.create(data);
    revalidatePath("/categories");
    revalidatePath("/products");
    return { ok: true, category: serializeCategory(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create category") };
  }
}

export async function updateCategory(
  id: string,
  input: CategoryFormInput,
): Promise<CategoryMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const doc = await Category.findByIdAndUpdate(id, data, { new: true });
    if (!doc) return { ok: false, error: "Category not found" };
    revalidatePath("/categories");
    revalidatePath("/products");
    return { ok: true, category: serializeCategory(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update category") };
  }
}

export async function deleteCategory(
  id: string,
): Promise<CategoryDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const category = await Category.findById(id).lean();
    if (!category) return { ok: true };
    const products = await Product.countDocuments({ category: category.name });
    if (products > 0) {
      return {
        ok: false,
        error: "Category is used by products and cannot be deleted",
      };
    }
    await Category.findByIdAndDelete(id);
    revalidatePath("/categories");
    revalidatePath("/products");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete category") };
  }
}
