"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getActiveBranchId } from "@/lib/branch";
import { dbConnect } from "@/lib/mongodb";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeProduct } from "@/lib/serializers";
import Category from "@/models/Category";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Product from "@/models/Product";
import Sale from "@/models/Sale";
import SliceRecord from "@/models/SliceRecord";
import StandardPack from "@/models/StandardPack";

import {
  inferFlagsForType,
  mutationErrorMessage,
  productSchema,
  type ProductDeleteResult,
  type ProductFormInput,
  type ProductMutationResult,
} from "@/server/products-shared";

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
