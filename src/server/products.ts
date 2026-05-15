"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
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

export async function listProducts(): Promise<SerializedProduct[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const docs = await Product.find().sort({ category: 1, name: 1 }).lean();
  return docs.map((d) => serializeProduct(d as never));
}

export async function listAvailableProducts(): Promise<SerializedProduct[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const docs = await Product.find({ available: true })
    .sort({ category: 1, name: 1 })
    .lean();
  return docs.map((d) => serializeProduct(d as never));
}

export async function getProduct(id: string): Promise<SerializedProduct | null> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const doc = await Product.findById(id).lean();
  return doc ? serializeProduct(doc as never) : null;
}

export async function createProduct(
  input: ProductFormInput,
): Promise<SerializedProduct> {
  const user = await requireUser(["admin", "manager"]);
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
  return serializeProduct(doc.toObject() as never);
}

export async function updateProduct(
  id: string,
  input: ProductFormInput,
): Promise<SerializedProduct> {
  const user = await requireUser(["admin", "manager"]);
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
  return serializeProduct(existing.toObject() as never);
}

export async function deleteProduct(id: string): Promise<void> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  await Product.findByIdAndDelete(id);
  revalidatePath("/products");
  revalidatePath("/inventory");
}

export async function adjustStock(input: {
  productId: string;
  quantity: number;
  reason?: string;
  action: "stock-in" | "stock-out" | "adjustment" | "waste";
}): Promise<SerializedProduct> {
  const user = await requireUser(["admin", "manager"]);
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
  return serializeProduct(product.toObject() as never);
}
