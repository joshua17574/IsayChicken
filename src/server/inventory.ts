"use server";

import { dbConnect } from "@/lib/mongodb";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import { serializeInventoryLog } from "@/lib/serializers";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import type { SerializedInventoryLog, SerializedProduct } from "@/types";
import { serializeProduct } from "@/lib/serializers";

export async function listInventoryLogs(
  limit = 100,
): Promise<SerializedInventoryLog[]> {
  // Only admin and manager can view full inventory audit logs
  await requirePermission(PERMISSIONS.VIEW_INVENTORY_LOGS);
  await dbConnect();
  const docs = await InventoryLog.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return docs.map((d) => serializeInventoryLog(d as never));
}

export async function listLowStockProducts(): Promise<SerializedProduct[]> {
  // All roles with VIEW_PRODUCTS can see low-stock warnings (operational need)
  await requirePermission(PERMISSIONS.VIEW_PRODUCTS);
  await dbConnect();
  const docs = await Product.find({
    $expr: { $lte: ["$stock", "$lowStockAlert"] },
  })
    .sort({ stock: 1 })
    .lean();
  return docs.map((d) => serializeProduct(d as never));
}