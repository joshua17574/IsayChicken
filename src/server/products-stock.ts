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
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import {
  actionError,
  actionErrorFrom,
  actionOk,
} from "@/server/action-result";

import {
  rateLimitInventoryMutation,
  type ProductStockMutationResult,
} from "@/server/products-shared";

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
