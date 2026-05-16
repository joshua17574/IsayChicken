"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth";
import { ORDER_STATUSES, PAYMENT_METHODS, type OrderStatus } from "@/lib/constants";
import { dbConnect } from "@/lib/mongodb";
import { serializeOrder } from "@/lib/serializers";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import type { SerializedOrder } from "@/types";

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<SerializedOrder> {
  await requireUser(["admin", "manager", "cashier", "kitchen"]);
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
  await requireUser(["admin", "manager", "cashier"]);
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
