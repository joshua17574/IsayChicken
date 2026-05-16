"use server";

import { Types } from "mongoose";

import { requirePermission } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { PERMISSIONS } from "@/lib/permissions";
import type { OrderStatus } from "@/lib/constants";
import { dbConnect } from "@/lib/mongodb";
import { serializeOrder } from "@/lib/serializers";
import { endOfDay, startOfDay } from "@/lib/utils";
import Order from "@/models/Order";
import type { SerializedOrder } from "@/types";

export async function listOrders(options: {
  status?: OrderStatus | "all";
  limit?: number;
  from?: Date;
  to?: Date;
  customerId?: string;
}): Promise<SerializedOrder[]> {
  await requirePermission(PERMISSIONS.VIEW_ORDERS);
  await dbConnect();
  const limit = Math.max(1, Math.min(200, Math.floor(options.limit ?? 100)));
  const branchId = await getActiveBranchId();
  const filter: Record<string, unknown> = { branchId };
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
    if (!Types.ObjectId.isValid(options.customerId)) return [];
    filter.customerId = new Types.ObjectId(options.customerId);
  }
  const docs = await Order.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return docs.map((d) => serializeOrder(d as never));
}

export async function getOrder(id: string): Promise<SerializedOrder | null> {
  await requirePermission(PERMISSIONS.VIEW_ORDERS);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await Order.findOne({ _id: id, branchId }).lean();
  return doc ? serializeOrder(doc as never) : null;
}

export async function todayOrderStats() {
  await requirePermission(PERMISSIONS.VIEW_ORDERS);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const from = startOfDay();
  const to = endOfDay();
  const [stats] = await Order.aggregate<{
    totalRevenue: number;
    totalOrders: number;
    pendingOrders: number;
  }>([
    { $match: { branchId, createdAt: { $gte: from, $lte: to } } },
    {
      $group: {
        _id: null,
        totalRevenue: {
          $sum: {
            $cond: [{ $ne: ["$status", "cancelled"] }, "$total", 0],
          },
        },
        totalOrders: { $sum: 1 },
        pendingOrders: {
          $sum: {
            $cond: [{ $in: ["$status", ["pending", "preparing"]] }, 1, 0],
          },
        },
      },
    },
    { $project: { _id: 0, totalRevenue: 1, totalOrders: 1, pendingOrders: 1 } },
  ]);
  return stats ?? { totalRevenue: 0, totalOrders: 0, pendingOrders: 0 };
}
