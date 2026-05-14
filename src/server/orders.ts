"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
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

  return serializeOrder(order.toObject() as never);
}

export async function listOrders(options: {
  status?: OrderStatus | "all";
  limit?: number;
  from?: Date;
  to?: Date;
  customerId?: string;
}): Promise<SerializedOrder[]> {
  await dbConnect();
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
  const docs = await Order.find(filter)
    .sort({ createdAt: -1 })
    .limit(options.limit ?? 100)
    .lean();
  return docs.map((d) => serializeOrder(d as never));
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
  return serializeOrder(doc.toObject() as never);
}

export async function todayOrderStats() {
  await dbConnect();
  const from = startOfDay();
  const to = endOfDay();
  const orders = await Order.find({
    createdAt: { $gte: from, $lte: to },
  }).lean();
  const totalRevenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + (o.total ?? 0), 0);
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(
    (o) => o.status === "pending" || o.status === "preparing",
  ).length;
  return { totalRevenue, totalOrders, pendingOrders };
}

