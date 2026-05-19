"use server";

import type { PipelineStage } from "mongoose";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import ExpenseBodega from "@/models/ExpenseBodega";
import Sale from "@/models/Sale";

import { type DateRangeFilter, isValidDate } from "@/server/profit/shared";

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

  const branchId = await getActiveBranchId();

  const revenuePipeline: PipelineStage[] = [
    { $match: { branchId, source: "bodega", saleDate: range } },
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
