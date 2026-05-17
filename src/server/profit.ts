"use server";

import { Types, type PipelineStage } from "mongoose";

import { requireUser } from "@/lib/auth";
import { toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import ExpenseBodega from "@/models/ExpenseBodega";
import Product from "@/models/Product";
import Sale from "@/models/Sale";

export type DateRangeFilter = {
  startDate: string;
  endDate: string;
};

export type BodegaProfitDay = {
  date: string;
  revenue: number;
  expenses: number;
  profit: number;
};

export type BodegaProfitReport = {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
  daily: BodegaProfitDay[];
};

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

function isValidDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Aggregates bodega revenue (sales with source="bodega") and bodega expenses
 * within a date range to produce a daily net-profit breakdown.
 */
export async function getBodegaProfitReport(
  filter: DateRangeFilter,
): Promise<BodegaProfitReport> {
  await requireUser(["admin", "manager"]);
  await dbConnect();

  const { startDate, endDate } = filter;
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return {
      startDate,
      endDate,
      totalRevenue: 0,
      totalExpenses: 0,
      netProfit: 0,
      daily: [],
    };
  }

  const range = toUtcDateRange(startDate, endDate);

  const revenuePipeline: PipelineStage[] = [
    { $match: { source: "bodega", saleDate: range } },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: "$saleDate", timezone: "UTC" },
        },
        revenue: { $sum: "$total" },
      },
    },
  ];
  const expensesPipeline: PipelineStage[] = [
    { $match: { expenseDate: range } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m-%d",
            date: "$expenseDate",
            timezone: "UTC",
          },
        },
        expenses: { $sum: "$amount" },
      },
    },
  ];

  const [revenueRows, expenseRows] = await Promise.all([
    Sale.aggregate<{ _id: string; revenue: number }>(revenuePipeline),
    ExpenseBodega.aggregate<{ _id: string; expenses: number }>(expensesPipeline),
  ]);

  const dayMap = new Map<string, { revenue: number; expenses: number }>();
  for (const row of revenueRows) {
    dayMap.set(row._id, {
      revenue: row.revenue,
      expenses: dayMap.get(row._id)?.expenses ?? 0,
    });
  }
  for (const row of expenseRows) {
    const existing = dayMap.get(row._id);
    dayMap.set(row._id, {
      revenue: existing?.revenue ?? 0,
      expenses: row.expenses,
    });
  }

  const daily: BodegaProfitDay[] = Array.from(dayMap.entries())
    .map(([date, value]) => ({
      date,
      revenue: value.revenue,
      expenses: value.expenses,
      profit: value.revenue - value.expenses,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalRevenue = daily.reduce((sum, row) => sum + row.revenue, 0);
  const totalExpenses = daily.reduce((sum, row) => sum + row.expenses, 0);

  return {
    startDate,
    endDate,
    totalRevenue,
    totalExpenses,
    netProfit: totalRevenue - totalExpenses,
    daily,
  };
}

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

  const rows = await Sale.aggregate<AggregatedRow>([
    { $match: { saleDate: range, source: { $ne: "bodega" } } },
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
