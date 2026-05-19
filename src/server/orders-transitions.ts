"use server";

import { revalidatePath } from "next/cache";

import { requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getActiveBranchId } from "@/lib/branch";
import { PERMISSIONS, ORDER_STATUS_TRANSITIONS } from "@/lib/permissions";
import { ORDER_STATUSES, PAYMENT_METHODS, type OrderStatus } from "@/lib/constants";
import { asMoney, sub } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { serializeOrder } from "@/lib/serializers";
import {
  type ActionResult,
  actionError,
  actionErrorFrom,
  actionOk,
} from "@/server/action-result";
import Customer from "@/models/Customer";
import Order from "@/models/Order";
import Payment from "@/models/Payment";
import type { SerializedOrder } from "@/types";
import type { Role } from "@/lib/constants";

const RATE_LIMITED_ERROR = "Too many requests. Please wait and try again.";

async function rateLimitOrderMutation(
  userId: string | null | undefined,
  scope: string,
): Promise<ActionResult<never> | null> {
  const result = await checkRateLimit({
    key: rateLimitKey(scope, userId),
    limit: 60,
    windowMs: 60_000,
  });
  if (result.allowed) return null;
  return actionError(RATE_LIMITED_ERROR);
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<ActionResult<SerializedOrder>> {
  try {
    // Require EDIT_ORDER permission (admin, manager, cashier, kitchen all have it)
    const user = await requirePermission(PERMISSIONS.EDIT_ORDER);

    const limited = await rateLimitOrderMutation(user.id, "order-status");
    if (limited) return limited;

    if (!ORDER_STATUSES.includes(status)) {
      return actionError("Invalid status");
    }

    await dbConnect();
    const branchId = await getActiveBranchId();
    const doc = await Order.findOne({ _id: id, branchId });
    if (!doc) return actionError("Order not found");

    const currentStatus = doc.status as string;

    // Admins bypass transition restrictions; all other roles must follow their allowed transitions
    if (user.role !== "admin") {
      const allowed =
        ORDER_STATUS_TRANSITIONS[user.role as Exclude<Role, "admin">]?.[currentStatus] ?? [];
      if (!allowed.includes(status)) {
        return actionError(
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

    if (status === "cancelled" && doc.customerId) {
      await Customer.findByIdAndUpdate(doc.customerId, {
        $inc: { totalOrders: -1, totalSpent: -doc.total },
      });
    }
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
    return actionOk(serializeOrder(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to update order status");
  }
}

export async function markOrderPaid(
  id: string,
  method: (typeof PAYMENT_METHODS)[number],
  amountReceived: number,
): Promise<ActionResult<SerializedOrder>> {
  try {
    // Only admin, manager, cashier -- kitchen must not mark orders paid
    const user = await requirePermission(PERMISSIONS.MARK_PAID);

    const limited = await rateLimitOrderMutation(user.id, "order-mark-paid");
    if (limited) return limited;

    await dbConnect();
    const branchId = await getActiveBranchId();
    const doc = await Order.findOne({ _id: id, branchId });
    if (!doc) return actionError("Order not found");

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
    return actionOk(serializeOrder(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to record payment");
  }
}
