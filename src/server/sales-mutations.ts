"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dbConnect } from "@/lib/mongodb";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeSale } from "@/lib/serializers";
import Counter from "@/models/Counter";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import Sale from "@/models/Sale";
import { buildTrustedSaleTotals } from "@/server/sale-calculations";
import {
  mutationErrorMessage,
  type SaleDeleteResult,
  type SaleFormInput,
  type SaleMutationResult,
  saleSchema,
} from "@/server/sales-shared";

async function latestReceiptNumberValue(): Promise<number> {
  const latest = await Sale.findOne({})
    .sort({ createdAt: -1 })
    .select({ receiptNumber: 1 })
    .lean();
  const lastRaw = latest?.receiptNumber?.toString() ?? "";
  const lastNumber = Number.parseInt(lastRaw.replace(/\D+/g, ""), 10);
  return Number.isFinite(lastNumber) ? lastNumber : 0;
}

async function nextReceiptNumber(): Promise<string> {
  const latest = await latestReceiptNumberValue();
  const counter = await Counter.findOneAndUpdate(
    { key: "saleReceiptNumber" },
    [
      {
        $set: {
          key: "saleReceiptNumber",
          value: {
            $add: [{ $max: [{ $ifNull: ["$value", 0] }, latest] }, 1],
          },
        },
      },
    ],
    { upsert: true, new: true },
  ).lean();
  return String(counter?.value ?? latest + 1).padStart(7, "0");
}

export async function createSale(
  input: SaleFormInput,
): Promise<SaleMutationResult> {
  try {
    const user = await requireUser(["admin", "manager", "cashier"]);
    const data = saleSchema.parse(input);
    await dbConnect();
    const saleDate = new Date(data.saleDate);
    if (Number.isNaN(saleDate.getTime())) {
      return { ok: false, error: "Invalid sale date" };
    }
    const customerId =
      data.customerId && Types.ObjectId.isValid(data.customerId)
        ? new Types.ObjectId(data.customerId)
        : null;
    const productIds: Types.ObjectId[] = [];
    for (const item of data.items) {
      if (!item.productId || !Types.ObjectId.isValid(item.productId)) {
        return { ok: false, error: "Invalid product" };
      }
      productIds.push(new Types.ObjectId(item.productId));
    }
    const productDocs = await Product.find({ _id: { $in: productIds } }).lean();
    const totals = buildTrustedSaleTotals({
      items: data.items,
      products: productDocs.map((product) => ({
        id: String(product._id),
        name: product.name,
        category: product.category,
        price: product.price,
        cost: product.cost ?? 0,
        stock: product.stock,
        available: product.available,
      })),
      discount: data.discount,
    });
    const receiptNumber = data.receiptNumber.trim() || (await nextReceiptNumber());

    let saleObject: unknown = null;
    await withOptionalTransaction(async (session) => {
      const [doc] = await Sale.create(
        [
          {
            receiptNumber,
            saleDate,
            customerId,
            customerName: data.customerName.trim(),
            source: data.source,
            items: totals.items.map((item) => ({
              ...item,
              productId: new Types.ObjectId(item.productId),
            })),
            subtotal: totals.subtotal,
            discount: totals.discount,
            total: totals.total,
            cashierId: user.id ? new Types.ObjectId(user.id) : null,
            cashierName: user.name,
            notes: data.notes ?? "",
          },
        ],
        sessionOptions(session),
      );
      if (!doc) throw new Error("Sale was not created");

      for (const item of totals.items) {
        const product = await Product.findOneAndUpdate(
          {
            _id: new Types.ObjectId(item.productId),
            available: true,
            stock: { $gte: item.quantity },
          },
          [
            {
              $set: {
                stock: { $subtract: ["$stock", item.quantity] },
                available: {
                  $gt: [{ $subtract: ["$stock", item.quantity] }, 0],
                },
              },
            },
          ],
          { new: false, ...sessionOptions(session) },
        );
        if (!product) throw new Error(`${item.productName} has insufficient stock`);
        const previousStock = product.stock;
        const newStock = previousStock - item.quantity;
        await InventoryLog.create(
          [
            {
              productId: product._id,
              productName: product.name,
              action: "sale",
              quantity: -item.quantity,
              previousStock,
              newStock,
              reason: `Sale receipt ${receiptNumber}`,
              userId: user.id || null,
              userName: user.name,
            },
          ],
          sessionOptions(session),
        );
      }

      if (customerId) {
        await Customer.findByIdAndUpdate(
          customerId,
          { $inc: { totalOrders: 1, totalSpent: totals.total } },
          sessionOptions(session),
        );
      }

      saleObject = doc.toObject();
    });
    if (!saleObject) {
      return { ok: false, error: "Sale was not created" };
    }

    revalidatePath("/sales");
    revalidatePath("/sales/grocery");
    revalidatePath("/sales/history");
    revalidatePath("/sales/per-item");
    revalidatePath("/inventory");
    revalidatePath("/products");
    revalidatePath("/customers");
    return { ok: true, sale: serializeSale(saleObject as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create sale") };
  }
}

export async function deleteSale(id: string): Promise<SaleDeleteResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const limited = await checkRateLimit({
      key: rateLimitKey("sale.delete", user.id),
      limit: 10,
      windowMs: 60_000,
    });
    if (!limited.allowed) {
      return {
        ok: false,
        error: "Too many delete attempts. Please wait and try again.",
      };
    }
    await dbConnect();
    let deleted = false;
    await withOptionalTransaction(async (session) => {
      const sale = await Sale.findById(id).session(session);
      if (!sale) return;
      // Reverse inventory side-effects so MongoDB stays consistent with the
      // removed sale: restore product stock and log a reversal entry.
      for (const item of sale.items) {
        if (!item.productId) continue;
        const product = await Product.findById(item.productId).session(session);
        if (!product) continue;
        const previousStock = product.stock;
        product.stock = previousStock + item.quantity;
        if (product.stock > 0 && !product.available) product.available = true;
        await product.save(sessionOptions(session));
        await InventoryLog.create(
          [
            {
              productId: product._id,
              productName: product.name,
              action: "adjustment",
              quantity: item.quantity,
              previousStock,
              newStock: product.stock,
              reason: `Sale deletion (receipt ${sale.receiptNumber || id})`,
              userId: user.id || null,
              userName: user.name,
            },
          ],
          sessionOptions(session),
        );
      }
      // Reverse customer rollup so totalOrders / totalSpent reflect reality.
      if (sale.customerId) {
        await Customer.findByIdAndUpdate(
          sale.customerId,
          { $inc: { totalOrders: -1, totalSpent: -sale.total } },
          sessionOptions(session),
        );
      }
      await sale.deleteOne(sessionOptions(session));
      await logAudit({
        action: "sale.delete",
        actor: user,
        entity: "sale",
        entityId: String(sale._id),
        before: {
          receiptNumber: sale.receiptNumber,
          customerName: sale.customerName,
          total: sale.total,
          itemsCount: sale.items.length,
        },
      });
      deleted = true;
    });
    if (!deleted) {
      return { ok: true };
    }
    revalidatePath("/sales");
    revalidatePath("/sales/history");
    revalidatePath("/sales/per-item");
    revalidatePath("/sales/grocery");
    revalidatePath("/inventory");
    revalidatePath("/products");
    revalidatePath("/customers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete sale") };
  }
}
