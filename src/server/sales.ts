"use server";

import { revalidatePath } from "next/cache";
import type { PipelineStage } from "mongoose";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeSale } from "@/lib/serializers";
import Sale, { SALE_SOURCES, type SaleSource } from "@/models/Sale";
import type {
  SerializedSale,
  SerializedSaleLine,
} from "@/types";

const saleItemSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Product is required"),
  category: z.string().optional().default(""),
  quantity: z.coerce.number().min(0).default(0),
  price: z.coerce.number().min(0).default(0),
  lineTotal: z.coerce.number().min(0).default(0),
  remarks: z.string().optional().default(""),
});

const saleSchema = z.object({
  receiptNumber: z.string().optional().default(""),
  saleDate: z.string().min(1, "Sale date is required"),
  customerId: z.string().optional().default(""),
  customerName: z.string().min(1, "Customer is required"),
  source: z.enum(SALE_SOURCES).default("whole"),
  items: z.array(saleItemSchema).min(1, "At least one item is required"),
  discount: z.coerce.number().min(0).default(0),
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

async function nextReceiptNumber(): Promise<string> {
  const latest = await Sale.findOne({})
    .sort({ createdAt: -1 })
    .select({ receiptNumber: 1 })
    .lean();
  const lastRaw = latest?.receiptNumber?.toString() ?? "";
  const lastNumber = Number.parseInt(lastRaw.replace(/\D+/g, ""), 10);
  const next = Number.isFinite(lastNumber) ? lastNumber + 1 : 1;
  return String(next).padStart(7, "0");
}

export async function createSale(
  input: SaleFormInput,
): Promise<SerializedSale> {
  const user = await requireUser(["admin", "manager", "cashier"]);
  const data = saleSchema.parse(input);
  await dbConnect();
  const saleDate = new Date(data.saleDate);
  if (Number.isNaN(saleDate.getTime())) {
    throw new Error("Invalid sale date");
  }
  const customerId =
    data.customerId && Types.ObjectId.isValid(data.customerId)
      ? new Types.ObjectId(data.customerId)
      : null;
  const items = data.items.map((item) => {
    const quantity = Number(item.quantity) || 0;
    const price = Number(item.price) || 0;
    const lineTotal = Number(item.lineTotal) || quantity * price;
    return {
      productId:
        item.productId && Types.ObjectId.isValid(item.productId)
          ? new Types.ObjectId(item.productId)
          : null,
      productName: item.productName.trim(),
      category: item.category ?? "",
      quantity,
      price,
      lineTotal,
      remarks: item.remarks ?? "",
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = Math.max(0, subtotal - data.discount);
  const receiptNumber = data.receiptNumber.trim() || (await nextReceiptNumber());
  const doc = await Sale.create({
    receiptNumber,
    saleDate,
    customerId,
    customerName: data.customerName.trim(),
    source: data.source,
    items,
    subtotal,
    discount: data.discount,
    total,
    cashierId: user.id ? new Types.ObjectId(user.id) : null,
    cashierName: user.name,
    notes: data.notes ?? "",
  });
  revalidatePath("/sales");
  revalidatePath("/sales/grocery");
  revalidatePath("/sales/history");
  revalidatePath("/sales/per-item");
  return serializeSale(doc.toObject() as never);
}

export async function deleteSale(id: string): Promise<void> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  await Sale.findByIdAndDelete(id);
  revalidatePath("/sales");
  revalidatePath("/sales/history");
  revalidatePath("/sales/per-item");
}
