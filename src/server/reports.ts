"use server";

import { dbConnect } from "@/lib/mongodb";
import { requirePermission } from "@/lib/auth";
import { PERMISSIONS } from "@/lib/permissions";
import Order from "@/models/Order";
import { endOfDay, startOfDay } from "@/lib/utils";

export type DateRange = { from: Date; to: Date };

export async function getSalesSummary(range: DateRange) {
  // Restricted to admin and manager only -- cashier and kitchen must not see revenue/profit data
  await requirePermission(PERMISSIONS.VIEW_REPORTS);
  await dbConnect();
  const orders = await Order.find({
    createdAt: { $gte: range.from, $lte: range.to },
    status: { $ne: "cancelled" },
  }).lean();

  const totalRevenue = orders.reduce((s, o) => s + (o.total ?? 0), 0);
  const totalCost = orders.reduce(
    (s, o) =>
      s +
      (o.items?.reduce(
        (cs, it) => cs + (it.cost ?? 0) * (it.quantity ?? 0),
        0,
      ) ?? 0),
    0,
  );
  const profit = totalRevenue - totalCost;
  const totalOrders = orders.length;
  const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const byPayment: Record<string, number> = {};
  const byOrderType: Record<string, number> = {};
  const productCounter: Record<string, { name: string; qty: number; revenue: number }> = {};

  for (const o of orders) {
    const method = o.paymentMethod ?? "unpaid";
    byPayment[method] = (byPayment[method] ?? 0) + (o.total ?? 0);
    const t = o.orderType ?? "dine-in";
    byOrderType[t] = (byOrderType[t] ?? 0) + (o.total ?? 0);
    for (const it of o.items ?? []) {
      const key = String(it.productId);
      const cur = productCounter[key] ?? {
        name: it.name,
        qty: 0,
        revenue: 0,
      };
      cur.qty += it.quantity;
      cur.revenue += it.subtotal;
      productCounter[key] = cur;
    }
  }

  const bestSellers = Object.values(productCounter)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 10);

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
  // Restricted to admin and manager only
  await requirePermission(PERMISSIONS.VIEW_REPORTS);
  await dbConnect();
  const orders = await Order.find({
    createdAt: { $gte: range.from, $lte: range.to },
    status: { $ne: "cancelled" },
  })
    .select("createdAt total")
    .lean();
  const buckets = new Map<string, number>();
  for (const o of orders) {
    const d = new Date(o.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    buckets.set(key, (buckets.get(key) ?? 0) + (o.total ?? 0));
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, total]) => ({ date, total }));
}

export async function todayQuickStats() {
  // Restricted to admin and manager only
  await requirePermission(PERMISSIONS.VIEW_REPORTS);
  return getSalesSummary({ from: startOfDay(), to: endOfDay() });
}