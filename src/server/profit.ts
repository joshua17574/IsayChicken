"use server";

import { Types, type PipelineStage } from "mongoose";

import { requireUser } from "@/lib/auth";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  type ExpenseCategory,
} from "@/lib/constants";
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

export type PriceAnalystRow = {
  productId: string;
  productName: string;
  category: string;
  unit: string;
  cost: number;
  price: number;
  margin: number;
  markupPercent: number;
  quantitySold: number;
  revenue: number;
  suggestedPrice: number;
};

export type PriceAnalystReport = {
  startDate: string;
  endDate: string;
  targetMarkupPercent: number;
  rows: PriceAnalystRow[];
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

  const [salesAgg, costAgg, expensesAgg] = await Promise.all([
    Sale.aggregate<{ _id: null; grossSales: number }>([
      { $match: { saleDate: range } },
      { $group: { _id: null, grossSales: { $sum: "$total" } } },
    ]),
    Sale.aggregate<{ _id: null; costOfSales: number }>([
      { $match: { saleDate: range } },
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
        { $match: { saleDate: range } },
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
        { $match: { saleDate: range } },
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

/**
 * Price Analyst — for every finished product, computes cost, current price,
 * actual markup, recent sales, and a suggested selling price based on a
 * target markup over current cost (mirrors the "Price Analyst" Excel sheet).
 */
export async function getPriceAnalystReport(
  filter: DateRangeFilter & { targetMarkupPercent?: number },
): Promise<PriceAnalystReport> {
  await requireUser(["admin", "manager"]);
  await dbConnect();

  const { startDate, endDate } = filter;
  const targetMarkupPercent = Math.max(
    0,
    Number(filter.targetMarkupPercent ?? 30),
  );
  const empty: PriceAnalystReport = {
    startDate,
    endDate,
    targetMarkupPercent,
    rows: [],
  };
  if (!isValidDate(startDate) || !isValidDate(endDate)) return empty;
  const range = toUtcDateRange(startDate, endDate);

  type SaleRow = {
    _id: Types.ObjectId;
    quantitySold: number;
    revenue: number;
  };
  const saleRows = await Sale.aggregate<SaleRow>([
    { $match: { saleDate: range } },
    { $unwind: "$items" },
    { $match: { "items.productId": { $ne: null } } },
    {
      $group: {
        _id: "$items.productId",
        quantitySold: { $sum: "$items.quantity" },
        revenue: { $sum: "$items.lineTotal" },
      },
    },
  ]);
  const saleMap = new Map<string, SaleRow>();
  for (const row of saleRows) saleMap.set(String(row._id), row);

  type ProductRow = {
    _id: Types.ObjectId;
    name: string;
    category: string;
    unit: string;
    cost: number;
    price: number;
  };
  const products = (await Product.find({}, {
    name: 1,
    category: 1,
    unit: 1,
    cost: 1,
    price: 1,
  })
    .sort({ category: 1, name: 1 })
    .lean()) as unknown as ProductRow[];

  const rows: PriceAnalystRow[] = products.map((product) => {
    const sale = saleMap.get(String(product._id));
    const cost = Number(product.cost ?? 0);
    const price = Number(product.price ?? 0);
    const margin = price - cost;
    const markupPercent = cost > 0 ? (margin / cost) * 100 : 0;
    const suggestedPrice = Math.round(cost * (1 + targetMarkupPercent / 100));
    return {
      productId: String(product._id),
      productName: product.name,
      category: product.category ?? "",
      unit: product.unit ?? "",
      cost,
      price,
      margin,
      markupPercent,
      quantitySold: sale?.quantitySold ?? 0,
      revenue: sale?.revenue ?? 0,
      suggestedPrice,
    };
  });

  rows.sort(
    (a, b) =>
      a.category.localeCompare(b.category) ||
      a.productName.localeCompare(b.productName),
  );

  return {
    startDate,
    endDate,
    targetMarkupPercent,
    rows,
  };
}
