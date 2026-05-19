"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { dbConnect } from "@/lib/mongodb";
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
  saleSchema,
  type SaleFormInput,
  type SaleMutationResult,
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

/**
 * Hot path: a single atomic `$inc` against an existing counter. The earlier
 * implementation always read `latestReceiptNumberValue()` first, which gave
 * concurrent callers two non-atomic round trips and a window where the read
 * could lag a fresh insert. We now only fall back to the seed query when the
 * counter has never been written (e.g. on a brand-new database, or after a
 * collection drop), and even then the seed itself runs as a single upsert
 * pipeline so concurrent seeders cannot hand out the same number.
 */
async function nextReceiptNumber(): Promise<string> {
  const incremented = await Counter.findOneAndUpdate(
    { key: "saleReceiptNumber" },
    { $inc: { value: 1 } },
    { new: true },
  ).lean();
  if (incremented) {
    return String(incremented.value).padStart(7, "0");
  }

  const latest = await latestReceiptNumberValue();
  const seeded = await Counter.findOneAndUpdate(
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
  return String(seeded?.value ?? latest + 1).padStart(7, "0");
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
    const branchId = await getActiveBranchId();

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
            branchId,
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
          { $inc: { totalBodegaSales: 1, totalSpent: totals.total } },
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
