"use server";

import { Types } from "mongoose";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import Sale from "@/models/Sale";

import { type DateRangeFilter, isValidDate } from "@/server/profit/shared";

export type ProductProfitRow = {
  productId: string | null;
  productName: string;
  category: string;
  quantitySold: number;
  unitCost: number;
  revenue: number;
  costOfGoods: number;
  profit: number;
  marginPercent: number;
};

export type ProductsProfitReport = {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  totalCost: number;
  netProfit: number;
  marginPercent: number;
  rows: ProductProfitRow[];
};

/**
 * Aggregates per-product profit for non-bodega sale lines within a date range.
 * Joins with the Product collection to get the current unit cost.
 */
export async function getProductsProfitReport(
  filter: DateRangeFilter,
): Promise<ProductsProfitReport> {
  await requireUser(["admin", "manager"]);
  await dbConnect();

  const { startDate, endDate } = filter;
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return {
      startDate,
      endDate,
      totalRevenue: 0,
      totalCost: 0,
      netProfit: 0,
      marginPercent: 0,
      rows: [],
    };
  }

  const range = toUtcDateRange(startDate, endDate);

  type AggregatedRow = {
    _id: { productId: Types.ObjectId | null; productName: string };
    category: string;
    quantitySold: number;
    revenue: number;
    unitCost: number;
  };

  const branchId = await getActiveBranchId();
  const rows = await Sale.aggregate<AggregatedRow>([
    { $match: { branchId, saleDate: range, source: { $ne: "bodega" } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: {
          productId: "$items.productId",
          productName: "$items.productName",
        },
        category: { $first: "$items.category" },
        quantitySold: { $sum: "$items.quantity" },
        revenue: { $sum: "$items.lineTotal" },
      },
    },
    {
      $lookup: {
        from: "products",
        localField: "_id.productId",
        foreignField: "_id",
        as: "product",
      },
    },
    {
      $addFields: {
        unitCost: { $ifNull: [{ $arrayElemAt: ["$product.cost", 0] }, 0] },
      },
    },
    { $project: { product: 0 } },
    { $sort: { revenue: -1 } },
  ]);

  const mapped: ProductProfitRow[] = rows.map((row) => {
    const quantitySold = row.quantitySold ?? 0;
    const revenue = row.revenue ?? 0;
    const unitCost = row.unitCost ?? 0;
    const costOfGoods = quantitySold * unitCost;
    const profit = revenue - costOfGoods;
    const marginPercent = revenue > 0 ? (profit / revenue) * 100 : 0;
    return {
      productId: row._id.productId ? String(row._id.productId) : null,
      productName: row._id.productName ?? "(unknown)",
      category: row.category ?? "",
      quantitySold,
      unitCost,
      revenue,
      costOfGoods,
      profit,
      marginPercent,
    };
  });

  const totalRevenue = mapped.reduce((sum, r) => sum + r.revenue, 0);
  const totalCost = mapped.reduce((sum, r) => sum + r.costOfGoods, 0);
  const netProfit = totalRevenue - totalCost;
  const marginPercent = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  return {
    startDate,
    endDate,
    totalRevenue,
    totalCost,
    netProfit,
    marginPercent,
    rows: mapped,
  };
}
