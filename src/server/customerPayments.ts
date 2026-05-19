"use server";

import { revalidatePath } from "next/cache";
import type { PipelineStage } from "mongoose";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { moneySchema, sub } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializeCustomerPayment } from "@/lib/serializers";
import Customer from "@/models/Customer";
import CustomerPayment from "@/models/CustomerPayment";
import Sale from "@/models/Sale";
import type {
  CustomerPaymentSummaryType,
  SerializedCustomerPayment,
  SerializedCustomerPaymentSummary,
} from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);
const positiveMoneyInputSchema = moneyInputSchema.refine((value) => value > 0, {
  message: "Amount must be greater than zero",
});

const paymentSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  customerName: z.string().optional().default(""),
  paymentDate: z.string().min(1, "Payment date is required"),
  amount: positiveMoneyInputSchema,
  referenceNo: z.string().optional().default(""),
  receiptImageUrl: z.string().optional().default(""),
  remarks: z.string().optional().default(""),
});

export type CustomerPaymentFormInput = z.infer<typeof paymentSchema>;

export type CustomerPaymentFilter = {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  customerName?: string;
};

export type CustomerPaymentListResult = {
  items: SerializedCustomerPayment[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type CustomerPaymentMutationResult =
  | { ok: true; payment: SerializedCustomerPayment }
  | { ok: false; error: string };

export type CustomerPaymentDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function parseDateRange(
  startDate?: string,
  endDate?: string,
): Record<string, Date> {
  const range: Record<string, Date> = {};
  if (startDate) {
    const from = new Date(`${startDate}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) range.$gte = from;
  }
  if (endDate) {
    const to = new Date(`${endDate}T23:59:59.999Z`);
    if (!Number.isNaN(to.getTime())) range.$lte = to;
  }
  return range;
}

function buildPaymentFilter(
  filter: CustomerPaymentFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange = parseDateRange(filter.startDate, filter.endDate);
  if (Object.keys(dateRange).length > 0) where.paymentDate = dateRange;
  if (filter.customerId && Types.ObjectId.isValid(filter.customerId)) {
    where.customerId = new Types.ObjectId(filter.customerId);
  } else if (filter.customerName) {
    const escaped = filter.customerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.customerName = { $regex: escaped, $options: "i" };
  }
  return where;
}

export async function listCustomerPaymentsPaged({
  startDate = "",
  endDate = "",
  customerId = "",
  customerName = "",
  page = 1,
  limit = 50,
}: CustomerPaymentFilter & {
  page?: number;
  limit?: number;
}): Promise<CustomerPaymentListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = { branchId, ...buildPaymentFilter({
    startDate,
    endDate,
    customerId,
    customerName,
  }) };
  const total = await CustomerPayment.countDocuments(where);
  const docs = await CustomerPayment.find(where)
    .sort({ paymentDate: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeCustomerPayment(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function summarizeCustomerPayments(
  filter: CustomerPaymentFilter,
): Promise<{
  count: number;
  totalAmount: number;
}> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const where = { branchId, ...buildPaymentFilter(filter) };
  const result = await CustomerPayment.aggregate<{
    _id: null;
    count: number;
    totalAmount: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        totalAmount: { $sum: "$amount" },
      },
    },
  ]);
  const summary = result[0];
  return {
    count: summary?.count ?? 0,
    totalAmount: summary?.totalAmount ?? 0,
  };
}

export async function listCustomerPaymentSummary({
  type = "All",
  search = "",
}: {
  type?: CustomerPaymentSummaryType;
  search?: string;
} = {}): Promise<SerializedCustomerPaymentSummary[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const customerWhere: Record<string, unknown> = {};
  if (type && type !== "All") customerWhere.type = type;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    customerWhere.name = { $regex: escaped, $options: "i" };
  }
  const customers = await Customer.find(customerWhere).sort({ name: 1 }).lean();
  if (customers.length === 0) return [];
  const customerIds = customers
    .map((c) => c._id)
    .filter(Boolean)
    .map((v) => new Types.ObjectId(String(v)));

  const salesPipeline: PipelineStage[] = [
    { $match: { branchId, customerId: { $in: customerIds } } },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$customerId",
        totalSales: { $sum: "$items.lineTotal" },
        totalPacks: { $sum: "$items.quantity" },
      },
    },
  ];
  const sales = await Sale.aggregate<{
    _id: Types.ObjectId;
    totalSales: number;
    totalPacks: number;
  }>(salesPipeline);
  const salesById = new Map<string, { totalSales: number; totalPacks: number }>();
  for (const row of sales) {
    salesById.set(String(row._id), {
      totalSales: row.totalSales ?? 0,
      totalPacks: row.totalPacks ?? 0,
    });
  }

  const paymentsAgg = await CustomerPayment.aggregate<{
    _id: Types.ObjectId;
    totalPaid: number;
  }>([
    { $match: { branchId, customerId: { $in: customerIds } } },
    {
      $group: {
        _id: "$customerId",
        totalPaid: { $sum: "$amount" },
      },
    },
  ]);
  const paidById = new Map<string, number>();
  for (const row of paymentsAgg) {
    paidById.set(String(row._id), row.totalPaid ?? 0);
  }

  return customers.map((c) => {
    const cid = String(c._id);
    const salesRow = salesById.get(cid);
    const totalSales = salesRow?.totalSales ?? 0;
    const totalPaid = paidById.get(cid) ?? 0;
    return {
      customerId: cid,
      customerName: c.name,
      customerType: c.type ?? "Sale",
      totalSales,
      totalPaid,
      balance: totalPaid >= totalSales ? 0 : sub(totalSales, totalPaid),
      totalPacks: salesRow?.totalPacks ?? 0,
    };
  });
}

export async function getCustomerPayment(
  id: string,
): Promise<SerializedCustomerPayment | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await CustomerPayment.findOne({ _id: id, branchId }).lean();
  return doc ? serializeCustomerPayment(doc as never) : null;
}

export async function createCustomerPayment(
  input: CustomerPaymentFormInput,
): Promise<CustomerPaymentMutationResult> {
  try {
    const user = await requireUser(["admin", "manager", "cashier"]);
    const data = paymentSchema.parse(input);
    await dbConnect();
    const paymentDate = new Date(data.paymentDate);
    if (Number.isNaN(paymentDate.getTime())) {
      return { ok: false, error: "Invalid payment date" };
    }
    if (!Types.ObjectId.isValid(data.customerId)) {
      return { ok: false, error: "Invalid customer" };
    }
    const customer = await Customer.findById(data.customerId).lean();
    if (!customer) return { ok: false, error: "Customer not found" };

    const branchId = await getActiveBranchId();
    const doc = await CustomerPayment.create({
      customerId: new Types.ObjectId(data.customerId),
      customerName: data.customerName?.trim() || customer.name,
      paymentDate,
      amount: data.amount,
      referenceNo: data.referenceNo ?? "",
      receiptImageUrl: data.receiptImageUrl ?? "",
      remarks: data.remarks ?? "",
      cashierId: user.id ? new Types.ObjectId(user.id) : null,
      cashierName: user.name,
      branchId,
    });
    revalidatePath("/payments");
    revalidatePath("/payments/new");
    return { ok: true, payment: serializeCustomerPayment(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to record payment") };
  }
}

export async function deleteCustomerPayment(
  id: string,
): Promise<CustomerPaymentDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const branchId = await getActiveBranchId();
    await CustomerPayment.findOneAndDelete({ _id: id, branchId });
    revalidatePath("/payments");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete payment") };
  }
}
