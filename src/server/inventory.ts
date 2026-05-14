"use server";

import { dbConnect } from "@/lib/mongodb";
import { serializeInventoryLog } from "@/lib/serializers";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import type { SerializedInventoryLog, SerializedProduct } from "@/types";
import { serializeProduct } from "@/lib/serializers";

export async function listInventoryLogs(
  limit = 100,
): Promise<SerializedInventoryLog[]> {
  await dbConnect();
  const docs = await InventoryLog.find()
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  return docs.map((d) => serializeInventoryLog(d as never));
}

export async function listLowStockProducts(): Promise<SerializedProduct[]> {
  await dbConnect();
  const docs = await Product.find({
    $expr: { $lte: ["$stock", "$lowStockAlert"] },
  })
    .sort({ stock: 1 })
    .lean();
  return docs.map((d) => serializeProduct(d as never));
}
