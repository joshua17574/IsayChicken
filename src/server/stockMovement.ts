"use server";

import { Types, type PipelineStage } from "mongoose";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import type {
  SerializedStockMovementRow,
  StockMovementFilter,
} from "@/types";

const STOCK_IN_ACTIONS = ["stock-in", "return"] as const;
const STOCK_OUT_ACTIONS = ["stock-out", "sale", "waste"] as const;
const MAX_STOCK_MOVEMENT_PRODUCTS = 1000;

function parseDateRange(
  startDate?: string,
  endDate?: string,
): Record<string, Date> | null {
  const range: Record<string, Date> = {};
  if (startDate) {
    const from = new Date(`${startDate}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) range.$gte = from;
  }
  if (endDate) {
    const to = new Date(`${endDate}T23:59:59.999Z`);
    if (!Number.isNaN(to.getTime())) range.$lte = to;
  }
  return Object.keys(range).length > 0 ? range : null;
}

function buildProductMatch(
  filter: StockMovementFilter,
  categoryWhere: Record<string, unknown> | null,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  if (categoryWhere) Object.assign(where, categoryWhere);
  if (filter.search) {
    const escaped = filter.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.name = { $regex: escaped, $options: "i" };
  }
  return where;
}

async function aggregateLogs(
  productIds: string[],
  filter: StockMovementFilter,
): Promise<
  Map<
    string,
    {
      inQty: number;
      outQty: number;
      lastUpdated: Date | null;
    }
  >
> {
  if (productIds.length === 0) return new Map();
  // $match in an aggregation pipeline does not auto-cast strings to
  // ObjectId the way `Model.find()` does, so we coerce here. Without
  // this the lookup silently returns no logs and every product reads
  // as 0 in/0 out.
  const objectIds = productIds
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));
  const match: Record<string, unknown> = {
    productId: { $in: objectIds },
  };
  const dateRange = parseDateRange(filter.startDate, filter.endDate);
  if (dateRange) match.createdAt = dateRange;

  const pipeline: PipelineStage[] = [
    { $match: match },
    {
      $group: {
        _id: "$productId",
        inQty: {
          $sum: {
            $cond: [
              { $in: ["$action", [...STOCK_IN_ACTIONS]] },
              { $abs: "$quantity" },
              0,
            ],
          },
        },
        outQty: {
          $sum: {
            $cond: [
              { $in: ["$action", [...STOCK_OUT_ACTIONS]] },
              { $abs: "$quantity" },
              0,
            ],
          },
        },
        lastUpdated: { $max: "$createdAt" },
      },
    },
  ];

  const rows = await InventoryLog.aggregate<{
    _id: unknown;
    inQty: number;
    outQty: number;
    lastUpdated: Date | null;
  }>(pipeline);

  const map = new Map<
    string,
    { inQty: number; outQty: number; lastUpdated: Date | null }
  >();
  for (const row of rows) {
    map.set(String(row._id), {
      inQty: row.inQty ?? 0,
      outQty: row.outQty ?? 0,
      lastUpdated: row.lastUpdated ?? null,
    });
  }
  return map;
}

async function listStockMovements(
  filter: StockMovementFilter,
  categoryWhere: Record<string, unknown> | null,
): Promise<SerializedStockMovementRow[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const productWhere = buildProductMatch(filter, categoryWhere);
  const products = await Product.find(productWhere)
    .sort({ name: 1 })
    .limit(MAX_STOCK_MOVEMENT_PRODUCTS)
    .lean();
  const productIds = products.map((p) => String(p._id));
  const aggs = await aggregateLogs(productIds, filter);
  const hasDateFilter =
    parseDateRange(filter.startDate, filter.endDate) !== null;

  return products
    .filter((p) => !hasDateFilter || aggs.has(String(p._id)))
    .map((p) => {
      const pid = String(p._id);
      const log = aggs.get(pid);
      const updated = log?.lastUpdated ?? p.updatedAt;
      return {
        productId: pid,
        productName: p.name,
        category: p.category ?? "",
        inPcs: log?.inQty ?? 0,
        inBags: 0,
        inKilos: 0,
        outQty: log?.outQty ?? 0,
        currentStock: p.stock,
        price: p.price,
        lastUpdated: updated
          ? updated.toISOString()
          : p.createdAt.toISOString(),
        createdAt: p.createdAt.toISOString(),
      };
    });
}

export async function listGroceryStockMovements(
  filter: StockMovementFilter = {},
): Promise<SerializedStockMovementRow[]> {
  return listStockMovements(filter, { productType: "finished" });
}

export async function listBodegaStockMovements(
  filter: StockMovementFilter = {},
): Promise<SerializedStockMovementRow[]> {
  return listStockMovements(filter, { productType: { $in: ["raw", "supply"] } });
}
