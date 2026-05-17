"use server";

import type { Model, PipelineStage } from "mongoose";

import { requireUser } from "@/lib/auth";
import { todayInTimezone, toUtcDateRange } from "@/lib/date-range";
import { dbConnect } from "@/lib/mongodb";
import Customer from "@/models/Customer";
import CustomerPayment from "@/models/CustomerPayment";
import Delivery from "@/models/Delivery";
import Sale from "@/models/Sale";
import Supplier from "@/models/Supplier";
import type { BusinessOverviewData } from "@/types";

async function sumField<TDoc>(
  model: Model<TDoc>,
  field: string,
  match: PipelineStage.Match["$match"],
): Promise<number> {
  const pipeline: PipelineStage[] = [
    { $match: match },
    { $group: { _id: null, total: { $sum: `$${field}` } } },
  ];
  const rows = await model.aggregate<{ total: number }>(pipeline);
  return rows[0]?.total ?? 0;
}

/**
 * Returns live counts and totals for the dashboard overview tiles. All money
 * values are returned in centavos and aggregated server-side.
 */
export async function getBusinessOverview(): Promise<BusinessOverviewData> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();

  const today = todayInTimezone();
  const monthStart = `${today.slice(0, 7)}-01`;
  const todayRange = toUtcDateRange(today, today);
  const monthRange = toUtcDateRange(monthStart, today);

  const [
    totalCustomers,
    totalSuppliers,
    totalSales,
    todaySales,
    monthSales,
    totalDeliveries,
    todayDeliveries,
    monthDeliveries,
    totalPayments,
    todayPayments,
    monthPayments,
  ] = await Promise.all([
    Customer.countDocuments({}),
    Supplier.countDocuments({}),
    sumField(Sale, "total", {}),
    sumField(Sale, "total", { saleDate: todayRange }),
    sumField(Sale, "total", { saleDate: monthRange }),
    sumField(Delivery, "totalAmount", {}),
    sumField(Delivery, "totalAmount", { deliveryDate: todayRange }),
    sumField(Delivery, "totalAmount", { deliveryDate: monthRange }),
    sumField(CustomerPayment, "amount", {}),
    sumField(CustomerPayment, "amount", { paymentDate: todayRange }),
    sumField(CustomerPayment, "amount", { paymentDate: monthRange }),
  ]);

  return {
    totalCustomers,
    totalSuppliers,
    totalSales,
    totalDeliveries,
    totalPayments,
    receivables: Math.max(0, totalSales - totalPayments),
    today: {
      sales: todaySales,
      deliveries: todayDeliveries,
      payments: todayPayments,
    },
    thisMonth: {
      sales: monthSales,
      deliveries: monthDeliveries,
      payments: monthPayments,
    },
  };
}
