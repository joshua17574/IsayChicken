"use server";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import type { ProductType } from "@/lib/constants";
import { dbConnect } from "@/lib/mongodb";
import { serializeProduct } from "@/lib/serializers";
import Product from "@/models/Product";
import type { SerializedProduct } from "@/types";

import type { ProductListResult } from "@/server/products-shared";

export async function listProductsPaged({
  category = "",
  search = "",
  page = 1,
  limit = 10,
  productTypes,
}: {
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
  productTypes?: ProductType[];
}): Promise<ProductListResult> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 10));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const branchId = await getActiveBranchId();
  const filter: Record<string, unknown> = { branchId };
  if (category) filter.category = category;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: escaped, $options: "i" };
  }
  if (productTypes && productTypes.length > 0) {
    filter.productType = { $in: productTypes };
  }
  const total = await Product.countDocuments(filter);
  const docs = await Product.find(filter)
    .sort({ category: 1, name: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeProduct(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function listProductCategoryNames(
  productTypes?: ProductType[],
): Promise<string[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const filter: Record<string, unknown> = { branchId };
  if (productTypes && productTypes.length > 0) {
    filter.productType = { $in: productTypes };
  }
  const names = await Product.distinct("category", filter);
  return (names as string[]).filter(Boolean).sort();
}

export async function listAvailableProducts(): Promise<SerializedProduct[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const docs = await Product.find({ available: true, branchId })
    .sort({ category: 1, name: 1 })
    .lean();
  return docs.map((d) => serializeProduct(d as never));
}

export async function getProduct(id: string): Promise<SerializedProduct | null> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await Product.findOne({ _id: id, branchId }).lean();
  return doc ? serializeProduct(doc as never) : null;
}
