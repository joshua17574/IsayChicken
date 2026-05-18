"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getActiveBranchId } from "@/lib/branch";
import {
  PRODUCT_TYPES,
  PRODUCT_UNITS,
  type ProductType,
} from "@/lib/constants";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeProduct } from "@/lib/serializers";
import {
  type ActionResult,
  actionError,
  actionErrorFrom,
  actionOk,
} from "@/server/action-result";
import Category from "@/models/Category";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Product from "@/models/Product";
import Sale from "@/models/Sale";
import SliceRecord from "@/models/SliceRecord";
import StandardPack from "@/models/StandardPack";
import type { SerializedProduct } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const booleanLike = z
  .union([z.boolean(), z.string()])
  .transform((v) => v === true || v === "true" || v === "on");

const productSchema = z.object({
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

function inferFlagsForType(productType: ProductType): {
  isRawMaterial: boolean;
  isFinishedGood: boolean;
} {
  if (productType === "raw") return { isRawMaterial: true, isFinishedGood: false };
  if (productType === "finished") return { isRawMaterial: false, isFinishedGood: true };
  return { isRawMaterial: false, isFinishedGood: false };
}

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

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

async function rateLimitInventoryMutation(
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
  const branchId = await getActiveBranchId();
  const filter: Record<string, unknown> = { branchId };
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
  const branchId = await getActiveBranchId();
  const names = await Product.distinct("category", { branchId });
  return (names as string[]).filter(Boolean).sort();
}

export async function stockInProduct(input: {
  productId: string;
  pcs: number;
  bags: number;
  kilos: number;
  remarks?: string;
}): Promise<ProductStockMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const limited = await rateLimitInventoryMutation(user.id, "inventory.stock-in");
    if (limited) return limited;
    await dbConnect();
    const branchId = await getActiveBranchId();
    const pcs = Math.max(0, Math.floor(Number(input.pcs) || 0));
    let saved: unknown = null;
    let notFound = false;
    await withOptionalTransaction(async (session) => {
      const product = await Product.findOne({ _id: input.productId, branchId }).session(session);
      if (!product) {
        notFound = true;
        return;
      }
      if (pcs <= 0) {
        saved = product.toObject();
        return;
      }
      const previousStock = product.stock;
      product.stock = previousStock + pcs;
      if (product.stock > 0 && !product.available) product.available = true;
      await product.save(sessionOptions(session));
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
            branchId,
          },
        ],
        sessionOptions(session),
      );
      await logAudit({
        action: "inventory.stock_in",
        actor: user,
        entity: "product",
        entityId: String(product._id),
        before: { stock: previousStock },
        after: { stock: product.stock },
        metadata: { source: "stock-in-form", pcs, remarks: input.remarks ?? "" },
      });
      saved = product.toObject();
    });
    if (notFound || !saved) return actionError("Product not found");
    revalidatePath("/products");
    revalidatePath("/inventory");
    return actionOk(serializeProduct(saved as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to add stock");
  }
}

export async function addBodegaStock(input: {
  productId: string;
  quantity: number;
  dateIn?: string;
  remarks?: string;
}): Promise<ProductStockMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const limited = await rateLimitInventoryMutation(user.id, "inventory.bodega-stock");
    if (limited) return limited;
    await dbConnect();
    const branchId = await getActiveBranchId();
    const qty = Math.max(0, Math.floor(Number(input.quantity) || 0));
    if (qty <= 0) return actionError("Quantity must be greater than zero");
    let saved: unknown = null;
    let notFound = false;
    await withOptionalTransaction(async (session) => {
      const product = await Product.findOne({ _id: input.productId, branchId }).session(session);
      if (!product) {
        notFound = true;
        return;
      }
      const previousStock = product.stock;
      product.stock = previousStock + qty;
      if (product.stock > 0 && !product.available) product.available = true;
      await product.save(sessionOptions(session));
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
            branchId,
          },
        ],
        sessionOptions(session),
      );
      await logAudit({
        action: "inventory.stock_in",
        actor: user,
        entity: "product",
        entityId: String(product._id),
        before: { stock: previousStock },
        after: { stock: product.stock },
        metadata: {
          source: "bodega",
          quantity: qty,
          dateIn: input.dateIn ?? "",
          remarks: input.remarks ?? "",
        },
      });
      saved = product.toObject();
    });
    if (notFound || !saved) return actionError("Product not found");
    revalidatePath("/products");
    revalidatePath("/products/bodega");
    revalidatePath("/inventory");
    return actionOk(serializeProduct(saved as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to add bodega stock");
  }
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

export async function createProduct(
  input: ProductFormInput,
): Promise<ProductMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const data = productSchema.parse(input);
    await dbConnect();
    const branchId = await getActiveBranchId();
    let created: unknown = null;
    await withOptionalTransaction(async (session) => {
      await Category.updateOne(
        { name: data.category },
        { $setOnInsert: { name: data.category, active: true } },
        { upsert: true, ...sessionOptions(session) },
      );
      const flags = inferFlagsForType(data.productType);
      const payload = {
        ...data,
        isRawMaterial: data.isRawMaterial || flags.isRawMaterial,
        isFinishedGood: data.isFinishedGood || flags.isFinishedGood,
        branchId,
      };
      const [doc] = await Product.create([payload], sessionOptions(session));
      if (!doc) throw new Error("Product was not created");
      await logAudit({
        action: "product.create",
        actor: user,
        entity: "product",
        entityId: String(doc._id),
        after: payload,
      });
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
              branchId,
            },
          ],
          sessionOptions(session),
        );
      }
      created = doc.toObject();
    });
    revalidatePath("/products");
    revalidatePath("/inventory");
    if (!created) {
      return { ok: false, error: "Product was not created" };
    }
    return { ok: true, product: serializeProduct(created as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create product") };
  }
}

export async function updateProduct(
  id: string,
  input: ProductFormInput,
): Promise<ProductMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const data = productSchema.parse(input);
    await dbConnect();
    const branchId = await getActiveBranchId();
    let saved: unknown = null;
    let notFound = false;
    await withOptionalTransaction(async (session) => {
      const existing = await Product.findOne({ _id: id, branchId }).session(session);
      if (!existing) {
        notFound = true;
        return;
      }

      const before = {
        name: existing.name,
        productCode: existing.productCode,
        category: existing.category,
        productType: existing.productType,
        unit: existing.unit,
        isRawMaterial: existing.isRawMaterial,
        isFinishedGood: existing.isFinishedGood,
        price: existing.price,
        cost: existing.cost,
        stock: existing.stock,
        lowStockAlert: existing.lowStockAlert,
        available: existing.available,
      };
      const previousStock = existing.stock;
      const flags = inferFlagsForType(data.productType);
      existing.name = data.name;
      existing.productCode = data.productCode;
      existing.category = data.category;
      existing.productType = data.productType;
      existing.unit = data.unit;
      existing.isRawMaterial = data.isRawMaterial || flags.isRawMaterial;
      existing.isFinishedGood = data.isFinishedGood || flags.isFinishedGood;
      existing.price = data.price;
      existing.cost = data.cost;
      existing.stock = data.stock;
      existing.lowStockAlert = data.lowStockAlert;
      existing.imageUrl = data.imageUrl;
      existing.available = data.available;
      existing.description = data.description;
      await existing.save(sessionOptions(session));
      await logAudit({
        action: "product.update",
        actor: user,
        entity: "product",
        entityId: String(existing._id),
        before,
        after: data,
      });

      await Category.updateOne(
        { name: data.category },
        { $setOnInsert: { name: data.category, active: true } },
        { upsert: true, ...sessionOptions(session) },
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
              branchId,
            },
          ],
          sessionOptions(session),
        );
      }
      saved = existing.toObject();
    });

    if (notFound || !saved) {
      return { ok: false, error: "Product not found" };
    }
    revalidatePath("/products");
    revalidatePath("/inventory");
    return { ok: true, product: serializeProduct(saved as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update product") };
  }
}

export async function deleteProduct(id: string): Promise<ProductDeleteResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    await dbConnect();
    const branchId = await getActiveBranchId();
    const deleted = await Product.findOneAndDelete({ _id: id, branchId });
    if (!deleted) {
      return { ok: true };
    }
    // Cascade-clear references in historical/related records so the product is
    // truly removed from MongoDB while preserving denormalized name/category
    // fields on the historical documents for audit/reporting.
    await Promise.all([
      Order.updateMany(
        { "items.productId": deleted._id, branchId },
        { $set: { "items.$[elem].productId": null } },
        { arrayFilters: [{ "elem.productId": deleted._id }] },
      ),
      Sale.updateMany(
        { "items.productId": deleted._id },
        { $set: { "items.$[elem].productId": null } },
        { arrayFilters: [{ "elem.productId": deleted._id }] },
      ),
      SliceRecord.updateMany(
        { mainProduct: deleted._id },
        { $set: { mainProduct: null } },
      ),
      SliceRecord.updateMany(
        { slicedProduct: deleted._id },
        { $set: { slicedProduct: null } },
      ),
      StandardPack.updateMany(
        { wholeChicken: deleted._id },
        { $set: { wholeChicken: null } },
      ),
      StandardPack.updateMany(
        { product: deleted._id },
        { $set: { product: null } },
      ),
    ]);
    await logAudit({
      action: "product.delete",
      actor: user,
      entity: "product",
      entityId: String(deleted._id),
      before: {
        name: deleted.name,
        category: deleted.category,
        price: deleted.price,
        stock: deleted.stock,
      },
    });
    revalidatePath("/products");
    revalidatePath("/inventory");
    revalidatePath("/sales");
    revalidatePath("/sales/history");
    revalidatePath("/sales/per-item");
    revalidatePath("/slicing/history");
    revalidatePath("/slicing/daily-summary");
    revalidatePath("/slicing/standard-packs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete product") };
  }
}

export async function adjustStock(input: {
  productId: string;
  quantity: number;
  reason?: string;
  action: "stock-in" | "stock-out" | "adjustment" | "waste";
}): Promise<ProductStockMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const limited = await rateLimitInventoryMutation(user.id, "inventory.adjust");
    if (limited) return limited;
    await dbConnect();
    const branchId = await getActiveBranchId();
    const quantity = Math.max(0, Math.floor(Number(input.quantity) || 0));
    if (input.action !== "adjustment" && quantity <= 0) {
      return actionError("Quantity must be greater than zero");
    }
    let saved: unknown = null;
    let notFound = false;
    await withOptionalTransaction(async (session) => {
      const product = await Product.findOne({ _id: input.productId, branchId }).session(session);
      if (!product) {
        notFound = true;
        return;
      }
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
      await product.save(sessionOptions(session));
      await logAudit({
        action: input.action === "stock-in" ? "inventory.stock_in" : "inventory.adjust",
        actor: user,
        entity: "product",
        entityId: String(product._id),
        before: { stock: previousStock },
        after: { stock: newStock },
        metadata: { action: input.action, quantity, reason: input.reason ?? "" },
      });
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
            branchId,
          },
        ],
        sessionOptions(session),
      );
      saved = product.toObject();
    });
    if (notFound || !saved) return actionError("Product not found");
    revalidatePath("/products");
    revalidatePath("/inventory");
    return actionOk(serializeProduct(saved as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to adjust stock");
  }
}
