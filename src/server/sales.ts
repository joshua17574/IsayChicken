"use server";

import { revalidatePath } from "next/cache";
import { Types, type PipelineStage } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { moneySchema } from "@/lib/money";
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
import Sale, { SALE_SOURCES, type SaleSource } from "@/models/Sale";
import { buildTrustedSaleTotals } from "@/server/sale-calculations";
import type {
  SerializedSale,
  SerializedSaleLine,
} from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const saleItemSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Product is required"),
  category: z.string().optional().default(""),
  quantity: z.coerce.number().min(0).default(0),
  price: moneyInputSchema.default(0),
  lineTotal: moneyInputSchema.default(0),
  remarks: z.string().optional().default(""),
});

const saleSchema = z.object({
  receiptNumber: z.string().optional().default(""),
  saleDate: z.string().min(1, "Sale date is required"),
  customerId: z.string().optional().default(""),
  customerName: z.string().min(1, "Customer is required"),
  source: z.enum(SALE_SOURCES).default("whole"),
  items: z.array(saleItemSchema).min(1, "At least one item is required"),
  discount: moneyInputSchema.default(0),
  notes: z.string().optional().default(""),
});

export type SaleFormInput = z.infer<typeof saleSchema>;

export type SaleFilter = {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  customerName?: string;
  receiptNumber?: string;
  source?: SaleSource | "";
  categories?: string[];
  products?: string[];
};

export type SaleListResult = {
  items: SerializedSale[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type SaleTotals = {
  count: number;
  totalQuantity: number;
  grandTotal: number;
};

export type SaleMutationResult =
  | { ok: true; sale: SerializedSale }
  | { ok: false; error: string };

export type SaleDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function parseDateRange(
  startDate?: string,
  endDate?: string,
): Record<string, Date> {
  const range: Record<string, Date> = {};
  if (startDate) {
    const from = new Date(`${startDate}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) range.$gte = from;
  }
  if (endDate) {
    const to = new Date(`${endDate}T23:59:59.999Z`);
    if (!Number.isNaN(to.getTime())) range.$lte = to;
  }
  return range;
}

function buildSaleFilter(filter: SaleFilter): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange = parseDateRange(filter.startDate, filter.endDate);
  if (Object.keys(dateRange).length > 0) where.saleDate = dateRange;
  if (filter.customerId && Types.ObjectId.isValid(filter.customerId)) {
    where.customerId = new Types.ObjectId(filter.customerId);
  } else if (filter.customerName) {
    const escaped = filter.customerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.customerName = { $regex: escaped, $options: "i" };
  }
  if (filter.receiptNumber) {
    const escaped = filter.receiptNumber.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );
    where.receiptNumber = { $regex: escaped, $options: "i" };
  }
  if (filter.source) where.source = filter.source;
  return where;
}

export async function listSalesPaged({
  startDate = "",
  endDate = "",
  customerId = "",
  customerName = "",
  page = 1,
  limit = 50,
}: SaleFilter & {
  page?: number;
  limit?: number;
}): Promise<SaleListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildSaleFilter({
    startDate,
    endDate,
    customerId,
    customerName,
  });
  const total = await Sale.countDocuments(where);
  const docs = await Sale.find(where)
    .sort({ saleDate: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeSale(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function summarizeSales(filter: SaleFilter): Promise<{
  count: number;
  totalAmount: number;
}> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const where = buildSaleFilter(filter);
  const result = await Sale.aggregate<{
    _id: null;
    count: number;
    totalAmount: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        totalAmount: { $sum: "$total" },
      },
    },
  ]);
  const summary = result[0];
  return {
    count: summary?.count ?? 0,
    totalAmount: summary?.totalAmount ?? 0,
  };
}

function buildSaleLineFilter(filter: SaleFilter): {
  $match: Record<string, unknown>;
  $itemMatch: Record<string, unknown> | null;
} {
  const top = buildSaleFilter(filter);
  const itemMatch: Record<string, unknown> = {};
  if (filter.categories && filter.categories.length > 0) {
    itemMatch["items.category"] = { $in: filter.categories };
  }
  if (filter.products && filter.products.length > 0) {
    itemMatch["items.productName"] = { $in: filter.products };
  }
  return {
    $match: top,
    $itemMatch: Object.keys(itemMatch).length > 0 ? itemMatch : null,
  };
}

export async function listSaleLines(
  filter: SaleFilter,
  options: { limit?: number } = {},
): Promise<SerializedSaleLine[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const { $match, $itemMatch } = buildSaleLineFilter(filter);
  const limit = Math.max(1, Math.min(5000, Math.floor(options.limit ?? 500)));
  const pipeline: PipelineStage[] = [
    { $match },
    { $sort: { saleDate: -1, createdAt: -1 } },
    { $limit: limit },
    { $unwind: "$items" },
  ];
  if ($itemMatch) pipeline.push({ $match: $itemMatch });
  pipeline.push({
    $project: {
      _id: 0,
      saleId: { $toString: "$_id" },
      receiptNumber: 1,
      saleDate: 1,
      customerName: 1,
      source: 1,
      category: "$items.category",
      productName: "$items.productName",
      quantity: "$items.quantity",
      price: "$items.price",
      lineTotal: "$items.lineTotal",
      remarks: "$items.remarks",
    },
  });
  const rows = await Sale.aggregate<{
    saleId: string;
    receiptNumber: string;
    saleDate: Date;
    customerName: string;
    source: SaleSource;
    category: string;
    productName: string;
    quantity: number;
    price: number;
    lineTotal: number;
    remarks?: string;
  }>(pipeline);
  return rows.map((row) => ({
    saleId: row.saleId,
    receiptNumber: row.receiptNumber,
    saleDate: row.saleDate.toISOString(),
    customerName: row.customerName ?? "",
    source: row.source,
    category: row.category ?? "",
    productName: row.productName,
    quantity: row.quantity,
    price: row.price,
    lineTotal: row.lineTotal,
    remarks: row.remarks ?? "",
  }));
}

export async function summarizeSaleLines(
  filter: SaleFilter,
): Promise<SaleTotals> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const { $match, $itemMatch } = buildSaleLineFilter(filter);
  const pipeline: PipelineStage[] = [
    { $match },
    { $unwind: "$items" },
  ];
  if ($itemMatch) pipeline.push({ $match: $itemMatch });
  pipeline.push({
    $group: {
      _id: null,
      count: { $sum: 1 },
      totalQuantity: { $sum: "$items.quantity" },
      grandTotal: { $sum: "$items.lineTotal" },
    },
  });
  const result = await Sale.aggregate<{
    _id: null;
    count: number;
    totalQuantity: number;
    grandTotal: number;
  }>(pipeline);
  const summary = result[0];
  return {
    count: summary?.count ?? 0,
    totalQuantity: summary?.totalQuantity ?? 0,
    grandTotal: summary?.grandTotal ?? 0,
  };
}

export async function listSaleLineCategories(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const values = await Sale.distinct("items.category");
  return (values as string[])
    .filter((value) => value && value.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function listSaleLineProductNames(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const values = await Sale.distinct("items.productName");
  return (values as string[])
    .filter((value) => value && value.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function getSale(id: string): Promise<SerializedSale | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await Sale.findById(id).lean();
  return doc ? serializeSale(doc as never) : null;
}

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
