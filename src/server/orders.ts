"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { memoize, invalidatePrefix } from "@/lib/cache";
import { dbConnect } from "@/lib/mongodb";
import {
  ORDER_STATUSES,
  ORDER_TYPES,
  PAYMENT_METHODS,
  type OrderStatus,
} from "@/lib/constants";
import { serializeOrder } from "@/lib/serializers";
import { endOfDay, generateOrderNumber, startOfDay } from "@/lib/utils";
import Customer from "@/models/Customer";
import InventoryLog from "@/models/InventoryLog";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import Product from "@/models/Product";
import Settings from "@/models/Settings";
import type { SerializedOrder } from "@/types";

const itemSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1),
  price: z.coerce.number().min(0),
  cost: z.coerce.number().min(0).default(0),
  quantity: z.coerce.number().int().min(1),
  note: z.string().optional().default(""),
  discount: z.coerce.number().min(0).default(0),
});

const splitPaymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  amount: z.coerce.number().min(0),
});

const createSchema = z.object({
  items: z.array(itemSchema).min(1, "Cart cannot be empty"),
  customerName: z.string().optional().default(""),
  customerId: z.string().optional().nullable(),
  tableNumber: z.string().optional().default(""),
  orderType: z.enum(ORDER_TYPES).default("dine-in"),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  splitPayments: z.array(splitPaymentSchema).optional().default([]),
  amountReceived: z.coerce.number().min(0).default(0),
  notes: z.string().optional().default(""),
  discount: z.coerce.number().min(0).default(0),
  taxPercent: z.coerce.number().min(0).default(0),
});

export type CreateOrderInput = z.infer<typeof createSchema>;

export async function createOrder(
  input: CreateOrderInput,
): Promise<SerializedOrder> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const data = createSchema.parse(input);
  await dbConnect();

  let settingsTax = data.taxPercent;
  if (!settingsTax) {
    const settings = await Settings.findOne();
    settingsTax = settings?.taxPercent ?? 0;
  }

  const items = data.items.map((it) => {
    const subtotal = Math.max(0, it.price * it.quantity - it.discount);
    return {
      productId: new Types.ObjectId(it.productId),
      name: it.name,
      price: it.price,
      cost: it.cost,
      quantity: it.quantity,
      note: it.note,
      discount: it.discount,
      subtotal,
    };
  });

  const itemSubtotal = items.reduce((sum, it) => sum + it.subtotal, 0);
  const totalCost = items.reduce(
    (sum, it) => sum + (it.cost ?? 0) * it.quantity,
    0,
  );
  const subtotal = itemSubtotal;
  const discount = data.discount;
  const taxable = Math.max(0, subtotal - discount);
  const taxPercent = settingsTax;
  const tax = +(taxable * (taxPercent / 100)).toFixed(2);
  const total = +(taxable + tax).toFixed(2);
  const splitTotal = data.splitPayments.reduce((s, p) => s + p.amount, 0);
  const effectiveReceived =
    data.paymentMethod === "split" && splitTotal > 0
      ? splitTotal
      : data.amountReceived;
  const change = Math.max(0, +(effectiveReceived - total).toFixed(2));
  const paymentStatus = data.paymentMethod
    ? effectiveReceived >= total
      ? "paid"
      : "unpaid"
    : "unpaid";

  const order = await Order.create({
    orderNumber: generateOrderNumber(),
    items,
    customerName: data.customerName,
    customerId: data.customerId ? new Types.ObjectId(data.customerId) : null,
    tableNumber: data.tableNumber,
    orderType: data.orderType,
    status: "pending",
    paymentStatus,
    paymentMethod: data.paymentMethod,
    splitPayments: data.paymentMethod === "split" ? data.splitPayments : [],
    amountReceived: effectiveReceived,
    change,
    subtotal,
    discount,
    tax,
    taxPercent,
    total,
    cashierId: user.id ? new Types.ObjectId(user.id) : null,
    cashierName: user.name,
    notes: data.notes,
    totalCost,
  });

  // Reduce stock and log
  for (const it of items) {
    const product = await Product.findById(it.productId);
    if (!product) continue;
    const previousStock = product.stock;
    const newStock = Math.max(0, previousStock - it.quantity);
    product.stock = newStock;
    if (product.stock === 0) product.available = false;
    await product.save();
    await InventoryLog.create({
      productId: product._id,
      productName: product.name,
      action: "sale",
      quantity: -it.quantity,
      previousStock,
      newStock,
      reason: `Sale on order ${order.orderNumber}`,
      userId: user.id || null,
      userName: user.name,
    });
  }

  // Record payment(s)
  if (paymentStatus === "paid" && data.paymentMethod) {
    if (data.paymentMethod === "split" && data.splitPayments.length > 0) {
      for (const sp of data.splitPayments) {
        if (sp.amount > 0) {
          await Payment.create({
            orderId: order._id,
            method: sp.method,
            amount: sp.amount,
          });
        }
      }
    } else {
      await Payment.create({
        orderId: order._id,
        method: data.paymentMethod,
        amount: effectiveReceived,
      });
    }
  }

  // Update customer aggregates
  if (data.customerId) {
    await Customer.findByIdAndUpdate(data.customerId, {
      $inc: { totalOrders: 1, totalSpent: total },
    });
  }

  revalidatePath("/orders");
  revalidatePath("/kitchen");
  revalidatePath("/dashboard");
  revalidatePath("/inventory");
  revalidatePath("/products");
  revalidatePath("/reports");
  invalidatePrefix("countByStatus:");
  invalidatePrefix("summary:");
  invalidatePrefix("byDay:");
  invalidatePrefix("todayOrderStats");
  invalidatePrefix("lowStock");
  invalidatePrefix("inventoryStats");

  return serializeOrder(order.toObject() as never);
}

export type ListOrdersOptions = {
  status?: OrderStatus | "all";
  limit?: number;
  page?: number;
  pageSize?: number;
  from?: Date;
  to?: Date;
  customerId?: string;
  q?: string;
  orderType?: string;
  paymentMethod?: string;
};

export type ListOrdersResult = {
  orders: SerializedOrder[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

function buildOrderFilter(options: ListOrdersOptions): Record<string, unknown> {
  const filter: Record<string, unknown> = {};
  if (options.status && options.status !== "all") {
    filter.status = options.status;
  }
  if (options.from || options.to) {
    filter.createdAt = {} as Record<string, Date>;
    if (options.from)
      (filter.createdAt as Record<string, Date>).$gte = options.from;
    if (options.to)
      (filter.createdAt as Record<string, Date>).$lte = options.to;
  }
  if (options.customerId) {
    filter.customerId = new Types.ObjectId(options.customerId);
  }
  if (options.orderType && options.orderType !== "all") {
    filter.orderType = options.orderType;
  }
  if (options.paymentMethod && options.paymentMethod !== "all") {
    filter.paymentMethod = options.paymentMethod;
  }
  const q = options.q?.trim();
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { orderNumber: { $regex: safe, $options: "i" } },
      { customerName: { $regex: safe, $options: "i" } },
      { cashierName: { $regex: safe, $options: "i" } },
    ];
  }
  return filter;
}

/**
 * Legacy entry — returns flat array. New callers should use listOrdersPaginated.
 */
export async function listOrders(
  options: ListOrdersOptions,
): Promise<SerializedOrder[]> {
  await dbConnect();
  const filter = buildOrderFilter(options);
  const docs = await Order.find(filter)
    .sort({ createdAt: -1 })
    .limit(options.limit ?? 100)
    .lean();
  return docs.map((d) => serializeOrder(d as never));
}

export async function listOrdersPaginated(
  options: ListOrdersOptions,
): Promise<ListOrdersResult> {
  await dbConnect();
  const filter = buildOrderFilter(options);
  const page = Math.max(1, Math.min(2000, Math.floor(options.page ?? 1)));
  const pageSize = Math.min(200, Math.max(1, Math.floor(options.pageSize ?? 50)));
  const isEmptyFilter = Object.keys(filter).length === 0;
  const isOnlyStatus =
    !isEmptyFilter &&
    Object.keys(filter).length === 1 &&
    typeof (filter as { status?: unknown }).status === "string";
  // Counting an unfiltered or status-only query at 1M+ rows is expensive
  // (200ms-500ms). For these common cases we fall back to estimated counts
  // which use collection metadata + a single index seek.
  const docsP = Order.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .lean();

  let totalP: Promise<number>;
  if (isEmptyFilter) {
    totalP = Order.estimatedDocumentCount();
  } else if (isOnlyStatus) {
    // Index-only count of a single status. Returns quickly even at 1M+.
    totalP = Order.countDocuments(filter);
  } else {
    // Heavy filter (regex search, multiple conditions). Cap exact counts at
    // 5,000 — beyond that, just report "5000+" to keep the page snappy.
    totalP = Order.countDocuments(filter, { limit: 5001 });
  }
  const [docs, total] = await Promise.all([docsP, totalP]);
  return {
    orders: docs.map((d) => serializeOrder(d as never)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function countOrdersByStatus(options: {
  from?: Date;
  to?: Date;
} = {}): Promise<Record<OrderStatus | "all", number>> {
  const cacheKey = `countByStatus:${options.from?.toISOString() ?? ""}:${options.to?.toISOString() ?? ""}`;
  return memoize(cacheKey, 15_000, () => computeCountOrdersByStatus(options));
}

async function computeCountOrdersByStatus(options: {
  from?: Date;
  to?: Date;
}): Promise<Record<OrderStatus | "all", number>> {
  await dbConnect();
  const dateFilter: Record<string, Date> = {};
  if (options.from) dateFilter.$gte = options.from;
  if (options.to) dateFilter.$lte = options.to;
  const hasDate = Object.keys(dateFilter).length > 0;
  const baseFilter: Record<string, unknown> = hasDate
    ? { createdAt: dateFilter }
    : {};

  // Parallel per-status countDocuments uses the {status:1, createdAt:-1}
  // compound index and runs much faster than a single aggregation that
  // groups across the whole collection.
  const statuses: OrderStatus[] = [
    "pending",
    "preparing",
    "ready",
    "completed",
    "cancelled",
  ];
  const [allCount, ...perStatus] = await Promise.all([
    hasDate
      ? Order.countDocuments(baseFilter)
      : Order.estimatedDocumentCount(),
    ...statuses.map((s) =>
      Order.countDocuments({ ...baseFilter, status: s }),
    ),
  ]);
  const counts: Record<OrderStatus | "all", number> = {
    all: allCount,
    pending: perStatus[0],
    preparing: perStatus[1],
    ready: perStatus[2],
    completed: perStatus[3],
    cancelled: perStatus[4],
  };
  return counts;
}

export async function getOrder(id: string): Promise<SerializedOrder | null> {
  await dbConnect();
  const doc = await Order.findById(id).lean();
  return doc ? serializeOrder(doc as never) : null;
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<SerializedOrder> {
  if (!ORDER_STATUSES.includes(status)) throw new Error("Invalid status");
  await dbConnect();
  const doc = await Order.findById(id);
  if (!doc) throw new Error("Order not found");
  doc.status = status;
  if (
    status === "completed" &&
    doc.paymentMethod &&
    (doc.amountReceived ?? 0) >= doc.total
  ) {
    doc.paymentStatus = "paid";
  }
  await doc.save();
  revalidatePath("/orders");
  revalidatePath("/kitchen");
  revalidatePath("/dashboard");
  invalidatePrefix("countByStatus:");
  invalidatePrefix("todayOrderStats");
  return serializeOrder(doc.toObject() as never);
}

export async function markOrderPaid(
  id: string,
  method: (typeof PAYMENT_METHODS)[number],
  amountReceived: number,
): Promise<SerializedOrder> {
  await dbConnect();
  const doc = await Order.findById(id);
  if (!doc) throw new Error("Order not found");
  doc.paymentMethod = method;
  doc.amountReceived = amountReceived;
  doc.change = Math.max(0, +(amountReceived - doc.total).toFixed(2));
  doc.paymentStatus = amountReceived >= doc.total ? "paid" : "unpaid";
  await doc.save();
  if (doc.paymentStatus === "paid") {
    await Payment.create({
      orderId: doc._id,
      method,
      amount: amountReceived,
    });
  }
  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath("/dashboard");
  invalidatePrefix("summary:");
  invalidatePrefix("byDay:");
  invalidatePrefix("todayOrderStats");
  return serializeOrder(doc.toObject() as never);
}

export async function todayOrderStats() {
  return memoize("todayOrderStats", 15_000, async () => {
    await dbConnect();
    const from = startOfDay();
    const to = endOfDay();
    const rows = await Order.aggregate<{
      _id: OrderStatus;
      count: number;
      revenue: number;
    }>([
      { $match: { createdAt: { $gte: from, $lte: to } } },
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          revenue: { $sum: "$total" },
        },
      },
    ]);
    let totalRevenue = 0;
    let totalOrders = 0;
    let pendingOrders = 0;
    for (const r of rows) {
      totalOrders += r.count;
      if (r._id !== "cancelled") totalRevenue += r.revenue;
      if (r._id === "pending" || r._id === "preparing")
        pendingOrders += r.count;
    }
    return { totalRevenue, totalOrders, pendingOrders };
  });
}

