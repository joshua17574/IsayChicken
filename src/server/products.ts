"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { invalidatePrefix } from "@/lib/cache";
import { dbConnect } from "@/lib/mongodb";
import { serializeProduct } from "@/lib/serializers";
import Category from "@/models/Category";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import type { SerializedProduct } from "@/types";

const productSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.string().min(1, "Category is required"),
  price: z.coerce.number().min(0),
  cost: z.coerce.number().min(0).default(0),
  stock: z.coerce.number().min(0).default(0),
  lowStockAlert: z.coerce.number().min(0).default(10),
  imageUrl: z.string().optional().default(""),
  available: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true" || v === "on")
    .optional()
    .default(true),
  description: z.string().optional().default(""),
});

export type ProductFormInput = z.infer<typeof productSchema>;

export type ProductSort = "name" | "price-asc" | "price-desc" | "stock-asc" | "stock-desc" | "created-desc";

export type ListProductsResult = {
  products: SerializedProduct[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type ListProductsOptions = {
  q?: string;
  category?: string;
  availability?: "all" | "available" | "hidden";
  stock?: "all" | "out" | "low" | "ok";
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
};

function buildProductFilter(options: ListProductsOptions): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  const q = options.q?.trim();
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: safe, $options: "i" };
  }
  if (options.category && options.category !== "all") {
    filter.category = options.category;
  }
  if (options.availability === "available") filter.available = true;
  else if (options.availability === "hidden") filter.available = false;
  if (options.stock === "out") filter.stock = { $lte: 0 };
  else if (options.stock === "low") {
    filter.$expr = { $and: [{ $gt: ["$stock", 0] }, { $lte: ["$stock", "$lowStockAlert"] }] };
  } else if (options.stock === "ok") {
    filter.$expr = { $gt: ["$stock", "$lowStockAlert"] };
  }
  return filter;
}

function buildProductSort(sort: ProductSort = "name"): Record<string, 1 | -1> {
  switch (sort) {
    case "price-asc":
      return { price: 1, name: 1 };
    case "price-desc":
      return { price: -1, name: 1 };
    case "stock-asc":
      return { stock: 1, name: 1 };
    case "stock-desc":
      return { stock: -1, name: 1 };
    case "created-desc":
      return { createdAt: -1 };
    case "name":
    default:
      return { category: 1, name: 1 };
  }
}

export async function listProducts(
  options: ListProductsOptions = {},
): Promise<ListProductsResult> {
  await dbConnect();
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(options.pageSize ?? 50)));
  const filter = buildProductFilter(options);
  const sort = buildProductSort(options.sort);
  const isEmptyFilter = Object.keys(filter).length === 0;
  const [docs, total] = await Promise.all([
    Product.find(filter)
      .sort(sort)
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    isEmptyFilter
      ? Product.estimatedDocumentCount()
      : Product.countDocuments(filter, { limit: 50001 }),
  ]);
  return {
    products: docs.map((d) => serializeProduct(d as never)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listAllProductsForExport(): Promise<SerializedProduct[]> {
  await dbConnect();
  const docs = await Product.find().sort({ category: 1, name: 1 }).lean();
  return docs.map((d) => serializeProduct(d as never));
}

export async function listAvailableProducts(options: { category?: string; q?: string; limit?: number } = {}): Promise<SerializedProduct[]> {
  await dbConnect();
  const filter: Record<string, unknown> = { available: true };
  if (options.category && options.category !== "All") {
    filter.category = options.category;
  }
  const q = options.q?.trim();
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: safe, $options: "i" };
  }
  const limit = Math.min(500, Math.max(1, Math.floor(options.limit ?? 200)));
  const docs = await Product.find(filter)
    .sort({ category: 1, name: 1 })
    .limit(limit)
    .lean();
  return docs.map((d) => serializeProduct(d as never));
}

export async function listProductCategoryFacets(): Promise<{ category: string; count: number }[]> {
  await dbConnect();
  const rows = await Product.aggregate<{ _id: string; count: number }>([
    { $group: { _id: "$category", count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((r) => ({ category: r._id, count: r.count }));
}

export async function getProduct(id: string): Promise<SerializedProduct | null> {
  await dbConnect();
  const doc = await Product.findById(id).lean();
  return doc ? serializeProduct(doc as never) : null;
}

export async function createProduct(
  input: ProductFormInput,
): Promise<SerializedProduct> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const data = productSchema.parse(input);
  await dbConnect();
  await Category.updateOne(
    { name: data.category },
    { $setOnInsert: { name: data.category, active: true } },
    { upsert: true },
  );
  const doc = await Product.create(data);
  if (data.stock > 0) {
    await InventoryLog.create({
      productId: doc._id,
      productName: doc.name,
      action: "stock-in",
      quantity: data.stock,
      previousStock: 0,
      newStock: data.stock,
      reason: "Initial stock",
      userId: user.id || null,
      userName: user.name,
    });
  }
  revalidatePath("/products");
  revalidatePath("/inventory");
  invalidatePrefix("lowStock");
  invalidatePrefix("inventoryStats");
  return serializeProduct(doc.toObject() as never);
}

export async function updateProduct(
  id: string,
  input: ProductFormInput,
): Promise<SerializedProduct> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const data = productSchema.parse(input);
  await dbConnect();
  const existing = await Product.findById(id);
  if (!existing) throw new Error("Product not found");

  const previousStock = existing.stock;
  existing.name = data.name;
  existing.category = data.category;
  existing.price = data.price;
  existing.cost = data.cost;
  existing.stock = data.stock;
  existing.lowStockAlert = data.lowStockAlert;
  existing.imageUrl = data.imageUrl;
  existing.available = data.available;
  existing.description = data.description;
  await existing.save();

  await Category.updateOne(
    { name: data.category },
    { $setOnInsert: { name: data.category, active: true } },
    { upsert: true },
  );

  if (previousStock !== data.stock) {
    await InventoryLog.create({
      productId: existing._id,
      productName: existing.name,
      action: "adjustment",
      quantity: data.stock - previousStock,
      previousStock,
      newStock: data.stock,
      reason: "Manual update via product form",
      userId: user.id || null,
      userName: user.name,
    });
  }

  revalidatePath("/products");
  revalidatePath("/inventory");
  invalidatePrefix("lowStock");
  invalidatePrefix("inventoryStats");
  return serializeProduct(existing.toObject() as never);
}

export async function deleteProduct(id: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await dbConnect();
  await Product.findByIdAndDelete(id);
  revalidatePath("/products");
  revalidatePath("/inventory");
  invalidatePrefix("lowStock");
  invalidatePrefix("inventoryStats");
}

export async function adjustStock(input: {
  productId: string;
  quantity: number;
  reason?: string;
  action: "stock-in" | "stock-out" | "adjustment" | "waste";
}): Promise<SerializedProduct> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await dbConnect();
  const product = await Product.findById(input.productId);
  if (!product) throw new Error("Product not found");
  const previousStock = product.stock;
  let newStock = previousStock;
  if (input.action === "stock-in") newStock = previousStock + input.quantity;
  else if (input.action === "stock-out" || input.action === "waste")
    newStock = Math.max(0, previousStock - input.quantity);
  else if (input.action === "adjustment") newStock = input.quantity;
  product.stock = newStock;
  if (product.stock === 0) product.available = false;
  if (product.stock > 0 && !product.available) product.available = true;
  await product.save();
  await InventoryLog.create({
    productId: product._id,
    productName: product.name,
    action: input.action,
    quantity: input.action === "adjustment" ? newStock - previousStock : input.quantity,
    previousStock,
    newStock,
    reason: input.reason ?? "",
    userId: user.id || null,
    userName: user.name,
  });
  revalidatePath("/products");
  revalidatePath("/inventory");
  invalidatePrefix("lowStock");
  invalidatePrefix("inventoryStats");
  return serializeProduct(product.toObject() as never);
}
