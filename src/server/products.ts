"use server";

import { revalidatePath } from "next/cache";
import mongoose from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeProduct } from "@/lib/serializers";
import Category from "@/models/Category";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Product from "@/models/Product";
import Sale from "@/models/Sale";
import SliceRecord from "@/models/SliceRecord";
import StandardPack from "@/models/StandardPack";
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

export type ProductListResult = {
  items: SerializedProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export async function listProducts(): Promise<SerializedProduct[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const docs = await Product.find().sort({ category: 1, name: 1 }).lean();
  return docs.map((d) => serializeProduct(d as never));
}

export async function listProductsPaged({
  category = "",
  search = "",
  page = 1,
  limit = 10,
}: {
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ProductListResult> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 10));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const filter: Record<string, unknown> = {};
  if (category) filter.category = category;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: escaped, $options: "i" };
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

export async function listProductCategoryNames(): Promise<string[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const names = await Product.distinct("category");
  return (names as string[]).filter(Boolean).sort();
}

export async function stockInProduct(input: {
  productId: string;
  pcs: number;
  bags: number;
  kilos: number;
  remarks?: string;
}): Promise<SerializedProduct> {
  const user = await requireUser(["admin", "manager"]);
  await dbConnect();
  const pcs = Math.max(0, Math.floor(Number(input.pcs) || 0));
  const session = await mongoose.startSession();
  let saved: unknown = null;
  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(input.productId).session(session);
      if (!product) throw new Error("Product not found");
      if (pcs <= 0) {
        saved = product.toObject();
        return;
      }
      const previousStock = product.stock;
      product.stock = previousStock + pcs;
      if (product.stock > 0 && !product.available) product.available = true;
      await product.save({ session });
      await InventoryLog.create(
        [
          {
            productId: product._id,
            productName: product.name,
            action: "stock-in",
            quantity: pcs,
            previousStock,
            newStock: product.stock,
            reason: input.remarks ?? "Stock In",
            userId: user.id || null,
            userName: user.name,
          },
        ],
        { session },
      );
      saved = product.toObject();
    });
  } finally {
    await session.endSession();
  }
  revalidatePath("/products");
  revalidatePath("/inventory");
  return serializeProduct(saved as never);
}

export async function addBodegaStock(input: {
  productId: string;
  quantity: number;
  dateIn?: string;
  remarks?: string;
}): Promise<SerializedProduct> {
  const user = await requireUser(["admin", "manager"]);
  await dbConnect();
  const qty = Math.max(0, Math.floor(Number(input.quantity) || 0));
  if (qty <= 0) throw new Error("Quantity must be greater than zero");
  const session = await mongoose.startSession();
  let saved: unknown = null;
  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(input.productId).session(session);
      if (!product) throw new Error("Product not found");
      const previousStock = product.stock;
      product.stock = previousStock + qty;
      if (product.stock > 0 && !product.available) product.available = true;
      await product.save({ session });
      await InventoryLog.create(
        [
          {
            productId: product._id,
            productName: product.name,
            action: "stock-in",
            quantity: qty,
            previousStock,
            newStock: product.stock,
            reason:
              input.remarks ||
              (input.dateIn ? `Bodega ${input.dateIn}` : "Bodega stock"),
            userId: user.id || null,
            userName: user.name,
          },
        ],
        { session },
      );
      saved = product.toObject();
    });
  } finally {
    await session.endSession();
  }
  revalidatePath("/products");
  revalidatePath("/products/bodega");
  revalidatePath("/inventory");
  return serializeProduct(saved as never);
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
  const session = await mongoose.startSession();
  let created: unknown = null;
  try {
    await session.withTransaction(async () => {
      await Category.updateOne(
        { name: data.category },
        { $setOnInsert: { name: data.category, active: true } },
        { upsert: true, session },
      );
      const [doc] = await Product.create([data], { session });
      if (data.stock > 0) {
        await InventoryLog.create(
          [
            {
              productId: doc._id,
              productName: doc.name,
              action: "stock-in",
              quantity: data.stock,
              previousStock: 0,
              newStock: data.stock,
              reason: "Initial stock",
              userId: user.id || null,
              userName: user.name,
            },
          ],
          { session },
        );
      }
      created = doc.toObject();
    });
  } finally {
    await session.endSession();
  }
  revalidatePath("/products");
  revalidatePath("/inventory");
  return serializeProduct(created as never);
}

export async function updateProduct(
  id: string,
  input: ProductFormInput,
): Promise<SerializedProduct> {
  const user = await requireUser(["admin", "manager"]);
  const data = productSchema.parse(input);
  await dbConnect();
  const session = await mongoose.startSession();
  let saved: unknown = null;
  try {
    await session.withTransaction(async () => {
      const existing = await Product.findById(id).session(session);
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
      await existing.save({ session });

      await Category.updateOne(
        { name: data.category },
        { $setOnInsert: { name: data.category, active: true } },
        { upsert: true, session },
      );

      if (previousStock !== data.stock) {
        await InventoryLog.create(
          [
            {
              productId: existing._id,
              productName: existing.name,
              action: "adjustment",
              quantity: data.stock - previousStock,
              previousStock,
              newStock: data.stock,
              reason: "Manual update via product form",
              userId: user.id || null,
              userName: user.name,
            },
          ],
          { session },
        );
      }
      saved = existing.toObject();
    });
  } finally {
    await session.endSession();
  }

  revalidatePath("/products");
  revalidatePath("/inventory");
  return serializeProduct(saved as never);
}

export async function deleteProduct(id: string): Promise<void> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const [orders, sales, sliceRecords, standardPacks] = await Promise.all([
    Order.countDocuments({ "items.productId": id }),
    Sale.countDocuments({ "items.productId": id }),
    SliceRecord.countDocuments({
      $or: [{ mainProduct: id }, { slicedProduct: id }],
    }),
    StandardPack.countDocuments({
      $or: [{ wholeChicken: id }, { product: id }],
    }),
  ]);
  if (orders + sales + sliceRecords + standardPacks > 0) {
    throw new Error("Product is used by historical records and cannot be deleted");
  }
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
  const quantity = Math.max(0, Math.floor(Number(input.quantity) || 0));
  if (input.action !== "adjustment" && quantity <= 0) {
    throw new Error("Quantity must be greater than zero");
  }
  const session = await mongoose.startSession();
  let saved: unknown = null;
  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(input.productId).session(session);
      if (!product) throw new Error("Product not found");
      const previousStock = product.stock;
      let newStock = previousStock;
      if (input.action === "stock-in") newStock = previousStock + quantity;
      else if (input.action === "stock-out" || input.action === "waste")
        newStock = Math.max(0, previousStock - quantity);
      else if (input.action === "adjustment")
        newStock = Math.max(0, Math.floor(Number(input.quantity) || 0));
      product.stock = newStock;
      if (product.stock === 0) product.available = false;
      if (product.stock > 0 && !product.available) product.available = true;
      await product.save({ session });
      await InventoryLog.create(
        [
          {
            productId: product._id,
            productName: product.name,
            action: input.action,
            quantity:
              input.action === "adjustment" ? newStock - previousStock : quantity,
            previousStock,
            newStock,
            reason: input.reason ?? "",
            userId: user.id || null,
            userName: user.name,
          },
        ],
        { session },
      );
      saved = product.toObject();
    });
  } finally {
    await session.endSession();
  }
  revalidatePath("/products");
  revalidatePath("/inventory");
  return serializeProduct(saved as never);
}
