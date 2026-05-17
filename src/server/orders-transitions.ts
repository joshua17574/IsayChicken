"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getActiveBranchId } from "@/lib/branch";
import { PERMISSIONS, ORDER_STATUS_TRANSITIONS } from "@/lib/permissions";
import { ORDER_STATUSES, PAYMENT_METHODS, type OrderStatus } from "@/lib/constants";
import { asMoney, sub } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializeOrder } from "@/lib/serializers";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import type { SerializedOrder } from "@/types";
import type { Role } from "@/lib/constants";

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<SerializedOrder> {
  // Require EDIT_ORDER permission (admin, manager, cashier, kitchen all have it)
  const user = await requirePermission(PERMISSIONS.EDIT_ORDER);

  if (!ORDER_STATUSES.includes(status)) throw new Error("Invalid status");

  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await Order.findOne({ _id: id, branchId });
  if (!doc) throw new Error("Order not found");

  const currentStatus = doc.status as string;

  // Admins bypass transition restrictions; all other roles must follow their allowed transitions
  if (user.role !== "admin") {
    const allowed =
      ORDER_STATUS_TRANSITIONS[user.role as Exclude<Role, "admin">]?.[currentStatus] ?? [];
    if (!allowed.includes(status)) {
      throw new Error(
        `Forbidden: ${user.role} cannot transition an order from "${currentStatus}" to "${status}"`,
      );
    }
  }

  const before = {
    status: doc.status,
    paymentStatus: doc.paymentStatus,
  };
  doc.status = status;
  if (
    status === "completed" &&
    doc.paymentMethod &&
    (doc.amountReceived ?? 0) >= doc.total
  ) {
    doc.paymentStatus = "paid";
  }
  await doc.save();
  await logAudit({
    action: "order.status_update",
    actor: user,
    entity: "order",
    entityId: String(doc._id),
    before,
    after: { status: doc.status, paymentStatus: doc.paymentStatus },
  });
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
  // Only admin, manager, cashier -- kitchen must not mark orders paid
  const user = await requirePermission(PERMISSIONS.MARK_PAID);

  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await Order.findOne({ _id: id, branchId });
  if (!doc) throw new Error("Order not found");
  const before = {
    paymentMethod: doc.paymentMethod,
    amountReceived: doc.amountReceived,
    change: doc.change,
    paymentStatus: doc.paymentStatus,
  };
  doc.paymentMethod = method;
  const received = asMoney(amountReceived);
  doc.amountReceived = received;
  doc.change = received > doc.total ? sub(received, doc.total) : asMoney(0);
  doc.paymentStatus = received >= doc.total ? "paid" : "unpaid";
  await doc.save();
  await logAudit({
    action: "order.payment_update",
    actor: user,
    entity: "order",
    entityId: String(doc._id),
    before,
    after: {
      paymentMethod: doc.paymentMethod,
      amountReceived: doc.amountReceived,
      change: doc.change,
      paymentStatus: doc.paymentStatus,
    },
  });
  if (doc.paymentStatus === "paid") {
    await Payment.create({
      orderId: doc._id,
      method,
      amount: received,
      branchId,
    });
  }
  revalidatePath("/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath("/dashboard");
  return serializeOrder(doc.toObject() as never);
}
