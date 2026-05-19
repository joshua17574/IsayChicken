"use server";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
} from "@/lib/constants";
import { toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import ExpenseBodega from "@/models/ExpenseBodega";
import Sale from "@/models/Sale";

import { type DateRangeFilter, isValidDate } from "@/server/profit/shared";

export type ComprehensiveIncomeCategoryRow = {
  category: string;
  grossSales: number;
  costOfSales: number;
  grossProfit: number;
};

export type ComprehensiveIncomeExpenseRow = {
  category: ExpenseCategory | "Uncategorized";
  label: string;
  amount: number;
};

export type ComprehensiveIncomeWeekRow = {
  weekStart: string;
  weekEnd: string;
  label: string;
  grossSales: number;
  costOfSales: number;
  grossProfit: number;
  operatingExpenses: number;
  netIncome: number;
};

export type ComprehensiveIncomeReport = {
  startDate: string;
  endDate: string;
  grossSales: number;
  costOfSales: number;
  grossProfit: number;
  operatingExpenses: number;
  netIncome: number;
  marginPercent: number;
  categories: ComprehensiveIncomeCategoryRow[];
  expenses: ComprehensiveIncomeExpenseRow[];
  weeks: ComprehensiveIncomeWeekRow[];
};

function addDaysUTC(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function startOfWeekUTC(date: Date): Date {
  // Week starts Monday (Excel report buckets weeks Mon–Sun).
  const day = date.getUTCDay();
  const offset = (day + 6) % 7; // 0 if Monday, 6 if Sunday
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() - offset,
    ),
  );
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function formatWeekLabel(start: Date, end: Date): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return `${fmt.format(start)}–${fmt.format(end)}`;
}

/**
 * Statement of Comprehensive Income matching the April-2026 Excel layout:
 *   Gross Sales      (per product category and per week)
 *   − Cost of Sales  (per product category and per week)
 *   = Gross Profit
 *   − Operating Expenses (per expense category)
 *   = Net Income
 */
export async function getComprehensiveIncomeStatement(
  filter: DateRangeFilter,
): Promise<ComprehensiveIncomeReport> {
  await requireUser(["admin", "manager"]);
  await dbConnect();

  const { startDate, endDate } = filter;
  const empty: ComprehensiveIncomeReport = {
    startDate,
    endDate,
    grossSales: 0,
    costOfSales: 0,
    grossProfit: 0,
    operatingExpenses: 0,
    netIncome: 0,
    marginPercent: 0,
    categories: [],
    expenses: [],
    weeks: [],
  };
  if (!isValidDate(startDate) || !isValidDate(endDate)) return empty;

  const range = toUtcDateRange(startDate, endDate);
  const branchId = await getActiveBranchId();

  type CategoryAgg = {
    _id: string | null;
    grossSales: number;
    costOfSales: number;
  };
  type ExpenseAgg = { _id: string | null; amount: number };
  type WeeklyAgg = {
    _id: string; // week-start ISO date string
    grossSales: number;
    costOfSales: number;
  };
  type WeeklyExpenseAgg = { _id: string; amount: number };

  const [categoryRows, expenseRows, weeklySaleRows, weeklyExpenseRows] =
    await Promise.all([
      Sale.aggregate<CategoryAgg>([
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
            _id: "$items.category",
            grossSales: { $sum: "$items.lineTotal" },
            costOfSales: { $sum: "$resolvedLineCost" },
          },
        },
      ]),
      ExpenseBodega.aggregate<ExpenseAgg>([
        { $match: { expenseDate: range } },
        { $group: { _id: "$category", amount: { $sum: "$amount" } } },
      ]),
      Sale.aggregate<WeeklyAgg>([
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
          $addFields: {
            // shift Sunday(0) to 6, Mon(1)→0..Sat(6)→5 (Monday-start ISO week)
            dayOfWeek: {
              $mod: [{ $add: [{ $dayOfWeek: "$saleDate" }, 5] }, 7],
            },
          },
        },
        {
          $addFields: {
            weekStart: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: {
                  $dateSubtract: {
                    startDate: "$saleDate",
                    unit: "day",
                    amount: "$dayOfWeek",
                  },
                },
                timezone: "UTC",
              },
            },
          },
        },
        {
          $group: {
            _id: "$weekStart",
            grossSales: { $sum: "$items.lineTotal" },
            costOfSales: { $sum: "$resolvedLineCost" },
          },
        },
      ]),
      ExpenseBodega.aggregate<WeeklyExpenseAgg>([
        { $match: { expenseDate: range } },
        {
          $addFields: {
            dayOfWeek: {
              $mod: [{ $add: [{ $dayOfWeek: "$expenseDate" }, 5] }, 7],
            },
          },
        },
        {
          $addFields: {
            weekStart: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: {
                  $dateSubtract: {
                    startDate: "$expenseDate",
                    unit: "day",
                    amount: "$dayOfWeek",
                  },
                },
                timezone: "UTC",
              },
            },
          },
        },
        { $group: { _id: "$weekStart", amount: { $sum: "$amount" } } },
      ]),
    ]);

  const categories: ComprehensiveIncomeCategoryRow[] = categoryRows
    .map((row) => {
      const grossSales = row.grossSales ?? 0;
      const costOfSales = row.costOfSales ?? 0;
      return {
        category: row._id || "Uncategorized",
        grossSales,
        costOfSales,
        grossProfit: grossSales - costOfSales,
      };
    })
    .sort((a, b) => b.grossSales - a.grossSales);

  const expenseAmountMap = new Map<string, number>();
  for (const row of expenseRows) {
    expenseAmountMap.set(row._id ?? "Uncategorized", row.amount ?? 0);
  }
  const expenses: ComprehensiveIncomeExpenseRow[] = [
    ...EXPENSE_CATEGORIES.map((category): ComprehensiveIncomeExpenseRow => ({
      category,
      label: EXPENSE_CATEGORY_LABELS[category],
      amount: expenseAmountMap.get(category) ?? 0,
    })),
  ];
  const uncategorized = expenseAmountMap.get("Uncategorized") ?? 0;
  if (uncategorized > 0) {
    expenses.push({
      category: "Uncategorized",
      label: "Uncategorized",
      amount: uncategorized,
    });
  }

  // Build a week-by-week breakdown spanning the entire filter range so weeks
  // with no activity still show up (matching the Excel layout).
  const weekStart = startOfWeekUTC(new Date(`${startDate}T00:00:00.000Z`));
  const endAnchor = new Date(`${endDate}T00:00:00.000Z`);
  const weekSaleMap = new Map<string, WeeklyAgg>(
    weeklySaleRows.map((row) => [row._id, row]),
  );
  const weekExpenseMap = new Map<string, number>(
    weeklyExpenseRows.map((row) => [row._id, row.amount ?? 0]),
  );
  const weeks: ComprehensiveIncomeWeekRow[] = [];
  let cursor = weekStart;
  while (cursor <= endAnchor) {
    const weekEnd = addDaysUTC(cursor, 6);
    const key = toIsoDate(cursor);
    const sales = weekSaleMap.get(key);
    const opex = weekExpenseMap.get(key) ?? 0;
    const grossSales = sales?.grossSales ?? 0;
    const costOfSales = sales?.costOfSales ?? 0;
    weeks.push({
      weekStart: key,
      weekEnd: toIsoDate(weekEnd),
      label: formatWeekLabel(cursor, weekEnd),
      grossSales,
      costOfSales,
      grossProfit: grossSales - costOfSales,
      operatingExpenses: opex,
      netIncome: grossSales - costOfSales - opex,
    });
    cursor = addDaysUTC(cursor, 7);
  }

  const totalGrossSales = categories.reduce((s, r) => s + r.grossSales, 0);
  const totalCostOfSales = categories.reduce((s, r) => s + r.costOfSales, 0);
  const totalOperatingExpenses = expenses.reduce(
    (s, r) => s + r.amount,
    0,
  );
  const grossProfit = totalGrossSales - totalCostOfSales;
  const netIncome = grossProfit - totalOperatingExpenses;
  const marginPercent =
    totalGrossSales > 0 ? (netIncome / totalGrossSales) * 100 : 0;

  return {
    startDate,
    endDate,
    grossSales: totalGrossSales,
    costOfSales: totalCostOfSales,
    grossProfit,
    operatingExpenses: totalOperatingExpenses,
    netIncome,
    marginPercent,
    categories,
    expenses,
    weeks,
  };
}
