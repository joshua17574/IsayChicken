"use server";

import { dbConnect } from "@/lib/mongodb";
import { memoize } from "@/lib/cache";
import { serializeInventoryLog, serializeProduct } from "@/lib/serializers";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import type { SerializedInventoryLog, SerializedProduct } from "@/types";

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

export type ListLowStockOptions = { limit?: number };

export async function listLowStockProducts(
  options: ListLowStockOptions = {},
): Promise<SerializedProduct[]> {
  const limit = Math.min(500, Math.max(1, Math.floor(options.limit ?? 100)));
  return memoize(`lowStock:${limit}`, 30_000, async () => {
    await dbConnect();
    const docs = await Product.find({
      $expr: { $lte: ["$stock", "$lowStockAlert"] },
    })
      .sort({ stock: 1 })
      .limit(limit)
      .lean();
    return docs.map((d) => serializeProduct(d as never));
  });
}

export async function countLowStockProducts(): Promise<number> {
  return memoize("lowStockCount", 30_000, async () => {
    await dbConnect();
    return Product.countDocuments({
      $expr: { $lte: ["$stock", "$lowStockAlert"] },
    });
  });
}

export async function getInventoryStats(): Promise<{
  total: number;
  outOfStock: number;
  lowStock: number;
  healthy: number;
}> {
  return memoize("inventoryStats", 30_000, async () => {
    await dbConnect();
    const rows = await Product.aggregate<{
      _id: "out" | "low" | "ok";
      count: number;
    }>([
      {
        $project: {
          bucket: {
            $switch: {
              branches: [
                { case: { $lte: ["$stock", 0] }, then: "out" },
                { case: { $lte: ["$stock", "$lowStockAlert"] }, then: "low" },
              ],
              default: "ok",
            },
          },
        },
      },
      { $group: { _id: "$bucket", count: { $sum: 1 } } },
    ]);
    const stats = { total: 0, outOfStock: 0, lowStock: 0, healthy: 0 };
    for (const r of rows) {
      stats.total += r.count;
      if (r._id === "out") stats.outOfStock = r.count;
      else if (r._id === "low") stats.lowStock = r.count;
      else stats.healthy = r.count;
    }
    return stats;
  });
}

export type InventoryListOptions = {
  q?: string;
  category?: string;
  status?: "all" | "out" | "low" | "ok";
  page?: number;
  pageSize?: number;
};

export type InventoryListResult = {
  products: SerializedProduct[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function listInventoryProducts(
  options: InventoryListOptions = {},
): Promise<InventoryListResult> {
  await dbConnect();
  const filter: Record<string, unknown> = {};
  const q = options.q?.trim();
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.name = { $regex: safe, $options: "i" };
  }
  if (options.category && options.category !== "all") {
    filter.category = options.category;
  }
  if (options.status === "out") filter.stock = { $lte: 0 };
  else if (options.status === "low") {
    filter.$expr = { $and: [{ $gt: ["$stock", 0] }, { $lte: ["$stock", "$lowStockAlert"] }] };
  } else if (options.status === "ok") {
    filter.$expr = { $gt: ["$stock", "$lowStockAlert"] };
  }
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Math.floor(options.pageSize ?? 50)));
  const isEmptyFilter = Object.keys(filter).length === 0;
  const [docs, total] = await Promise.all([
    Product.find(filter)
      .sort({ category: 1, name: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    isEmptyFilter
      ? Product.estimatedDocumentCount()
      : Product.countDocuments(filter, { limit: 50001 }),
  ]);
  return {
    products: docs.map((d) => serializeProduct(d as never)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
