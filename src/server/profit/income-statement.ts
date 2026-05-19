"use server";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import ExpenseBodega from "@/models/ExpenseBodega";
import Sale from "@/models/Sale";

import { type DateRangeFilter, isValidDate } from "@/server/profit/shared";

export type IncomeStatementReport = {
  startDate: string;
  endDate: string;
  grossSales: number;
  costOfSales: number;
  grossProfit: number;
  operatingExpenses: number;
  netIncome: number;
  marginPercent: number;
};

/**
 * Builds an income statement: Gross Sales − Cost of Sales = Gross Profit,
 * Gross Profit − Operating Expenses = Net Income.
 *
 * Cost of sales prefers the per-item lineCost captured at sale time and falls
 * back to the current product cost when an older sale predates that field.
 */
export async function getIncomeStatement(
  filter: DateRangeFilter,
): Promise<IncomeStatementReport> {
  await requireUser(["admin", "manager"]);
  await dbConnect();

  const { startDate, endDate } = filter;
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return {
      startDate,
      endDate,
      grossSales: 0,
      costOfSales: 0,
      grossProfit: 0,
      operatingExpenses: 0,
      netIncome: 0,
      marginPercent: 0,
    };
  }

  const range = toUtcDateRange(startDate, endDate);
  const branchId = await getActiveBranchId();

  const [salesAgg, costAgg, expensesAgg] = await Promise.all([
    Sale.aggregate<{ _id: null; grossSales: number }>([
      { $match: { branchId, saleDate: range } },
      { $group: { _id: null, grossSales: { $sum: "$total" } } },
    ]),
    Sale.aggregate<{ _id: null; costOfSales: number }>([
      { $match: { branchId, saleDate: range } },
      { $unwind: "$items" },
      {
        $lookup: {
          from: "products",
          localField: "items.productId",
          foreignField: "_id",
          as: "product",
        },
      },
      {
        $addFields: {
          resolvedLineCost: {
            $cond: [
              { $gt: [{ $ifNull: ["$items.lineCost", 0] }, 0] },
              "$items.lineCost",
              {
                $multiply: [
                  {
                    $ifNull: [
                      { $arrayElemAt: ["$product.cost", 0] },
                      0,
                    ],
                  },
                  { $ifNull: ["$items.quantity", 0] },
                ],
              },
            ],
          },
        },
      },
      {
        $group: {
          _id: null,
          costOfSales: { $sum: "$resolvedLineCost" },
        },
      },
    ]),
    ExpenseBodega.aggregate<{ _id: null; operatingExpenses: number }>([
      { $match: { expenseDate: range } },
      { $group: { _id: null, operatingExpenses: { $sum: "$amount" } } },
    ]),
  ]);

  const grossSales = salesAgg[0]?.grossSales ?? 0;
  const costOfSales = costAgg[0]?.costOfSales ?? 0;
  const operatingExpenses = expensesAgg[0]?.operatingExpenses ?? 0;
  const grossProfit = grossSales - costOfSales;
  const netIncome = grossProfit - operatingExpenses;
  const marginPercent = grossSales > 0 ? (netIncome / grossSales) * 100 : 0;

  return {
    startDate,
    endDate,
    grossSales,
    costOfSales,
    grossProfit,
    operatingExpenses,
    netIncome,
    marginPercent,
  };
}
