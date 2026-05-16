"use server";

import { dbConnect } from "@/lib/mongodb";
import { requirePermission } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { PERMISSIONS } from "@/lib/permissions";
import Order from "@/models/Order";
import { endOfDay, startOfDay } from "@/lib/utils";

export type DateRange = { from: Date; to: Date };

export async function getSalesSummary(range: DateRange) {
  // Restricted to admin and manager only -- cashier and kitchen must not see revenue/profit data
  await requirePermission(PERMISSIONS.VIEW_REPORTS);
  const branchId = await getActiveBranchId();
  await dbConnect();
  const [summary] = await Order.aggregate<{
    totals: { totalRevenue: number; totalCost: number; totalOrders: number }[];
    byPayment: { _id: string; total: number }[];
    byOrderType: { _id: string; total: number }[];
    bestSellers: { name: string; qty: number; revenue: number }[];
  }>([
    {
      $match: {
        branchId,
        createdAt: { $gte: range.from, $lte: range.to },
        status: { $ne: "cancelled" },
      },
    },
    {
      $facet: {
        totals: [
          {
            $project: {
              total: 1,
              itemCost: {
                $sum: {
                  $map: {
                    input: "$items",
                    as: "item",
                    in: {
                      $multiply: [
                        { $ifNull: ["$$item.cost", 0] },
                        { $ifNull: ["$$item.quantity", 0] },
                      ],
                    },
                  },
                },
              },
            },
          },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$total" },
              totalCost: { $sum: "$itemCost" },
              totalOrders: { $sum: 1 },
            },
          },
        ],
        byPayment: [
          {
            $group: {
              _id: { $ifNull: ["$paymentMethod", "unpaid"] },
              total: { $sum: "$total" },
            },
          },
        ],
        byOrderType: [
          {
            $group: {
              _id: { $ifNull: ["$orderType", "dine-in"] },
              total: { $sum: "$total" },
            },
          },
        ],
        bestSellers: [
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
        ],
      },
    },
  ]);

  const totals = summary?.totals[0];
  const totalRevenue = totals?.totalRevenue ?? 0;
  const totalCost = totals?.totalCost ?? 0;
  const profit = totalRevenue - totalCost;
  const totalOrders = totals?.totalOrders ?? 0;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const byPayment = Object.fromEntries(
    (summary?.byPayment ?? []).map((row) => [row._id, row.total]),
  );
  const byOrderType = Object.fromEntries(
    (summary?.byOrderType ?? []).map((row) => [row._id, row.total]),
  );

  return {
    totalRevenue,
    totalCost,
    profit,
    totalOrders,
    averageOrderValue,
    byPayment,
    byOrderType,
    bestSellers: summary?.bestSellers ?? [],
  };
}

export async function getSalesByDay(range: DateRange) {
  // Restricted to admin and manager only
  await requirePermission(PERMISSIONS.VIEW_REPORTS);
  const branchId = await getActiveBranchId();
  await dbConnect();
  const rows = await Order.aggregate<{ _id: string; total: number }>([
    {
      $match: {
        branchId,
        createdAt: { $gte: range.from, $lte: range.to },
        status: { $ne: "cancelled" },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m-%d",
            date: "$createdAt",
            timezone: "Asia/Manila",
          },
        },
        total: { $sum: "$total" },
      },
    },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ date: row._id, total: row.total }));
}

export async function todayQuickStats() {
  // Restricted to admin and manager only
  await requirePermission(PERMISSIONS.VIEW_REPORTS);
  return getSalesSummary({ from: startOfDay(), to: endOfDay() });
}
