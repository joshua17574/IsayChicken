"use server";

import { Types } from "mongoose";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import Product from "@/models/Product";
import Sale from "@/models/Sale";

import { type DateRangeFilter, isValidDate } from "@/server/profit/shared";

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
  const branchId = await getActiveBranchId();
  const saleRows = await Sale.aggregate<SaleRow>([
    { $match: { branchId, saleDate: range } },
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
