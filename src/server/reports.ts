"use server";

import { dbConnect } from "@/lib/mongodb";
import { memoize } from "@/lib/cache";
import Order from "@/models/Order";
import { endOfDay, startOfDay } from "@/lib/utils";

export type DateRange = { from: Date; to: Date };

export type SalesSummary = {
  totalRevenue: number;
  totalCost: number;
  profit: number;
  totalOrders: number;
  averageOrderValue: number;
  byPayment: Record<string, number>;
  byOrderType: Record<string, number>;
  bestSellers: { name: string; qty: number; revenue: number }[];
};

export async function getSalesSummary(range: DateRange): Promise<SalesSummary> {
  const cacheKey = `summary:${range.from.toISOString()}:${range.to.toISOString()}`;
  return memoize(cacheKey, 30_000, () => computeSalesSummary(range));
}

async function computeSalesSummary(range: DateRange): Promise<SalesSummary> {
  await dbConnect();
  const match = {
    createdAt: { $gte: range.from, $lte: range.to },
    status: { $ne: "cancelled" as const },
  };

  const [totals, payment, orderType, bestSellers] = await Promise.all([
    Order.aggregate<{
      _id: null;
      totalRevenue: number;
      totalCost: number;
      totalOrders: number;
    }>([
      { $match: match },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$total" },
          totalOrders: { $sum: 1 },
          totalCost: { $sum: { $ifNull: ["$totalCost", 0] } },
        },
      },
    ]),
    Order.aggregate<{ _id: string; total: number }>([
      { $match: match },
      { $group: { _id: { $ifNull: ["$paymentMethod", "unpaid"] }, total: { $sum: "$total" } } },
    ]),
    Order.aggregate<{ _id: string; total: number }>([
      { $match: match },
      { $group: { _id: { $ifNull: ["$orderType", "dine-in"] }, total: { $sum: "$total" } } },
    ]),
    Order.aggregate<{ name: string; qty: number; revenue: number }>([
      { $match: match },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          name: { $first: "$items.name" },
          qty: { $sum: "$items.quantity" },
          revenue: { $sum: "$items.subtotal" },
        },
      },
      { $sort: { qty: -1 } },
      { $limit: 10 },
      { $project: { _id: 0, name: 1, qty: 1, revenue: 1 } },
    ]),
  ]);

  const totalRevenue = totals[0]?.totalRevenue ?? 0;
  const totalCost = totals[0]?.totalCost ?? 0;
  const totalOrders = totals[0]?.totalOrders ?? 0;
  const profit = totalRevenue - totalCost;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const byPayment: Record<string, number> = {};
  for (const row of payment) byPayment[row._id ?? "unpaid"] = row.total;
  const byOrderType: Record<string, number> = {};
  for (const row of orderType) byOrderType[row._id ?? "dine-in"] = row.total;

  return {
    totalRevenue,
    totalCost,
    profit,
    totalOrders,
    averageOrderValue,
    byPayment,
    byOrderType,
    bestSellers,
  };
}

export async function getSalesByDay(range: DateRange) {
  const cacheKey = `byDay:${range.from.toISOString()}:${range.to.toISOString()}`;
  return memoize(cacheKey, 30_000, async () => {
    await dbConnect();
    const rows = await Order.aggregate<{ _id: string; total: number }>([
      {
        $match: {
          createdAt: { $gte: range.from, $lte: range.to },
          status: { $ne: "cancelled" },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$createdAt" },
          },
          total: { $sum: "$total" },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    return rows.map((r) => ({ date: r._id, total: r.total }));
  });
}

export async function todayQuickStats() {
  return getSalesSummary({ from: startOfDay(), to: endOfDay() });
}
