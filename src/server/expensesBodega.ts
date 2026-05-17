"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializeExpenseBodega } from "@/lib/serializers";
import ExpenseBodega from "@/models/ExpenseBodega";
import type {
  ExpenseBodegaFilter,
  SerializedExpenseBodega,
} from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);
const positiveMoneyInputSchema = moneyInputSchema.refine((value) => value > 0, {
  message: "Amount must be greater than zero",
});

const expenseSchema = z.object({
  name: z.string().min(1, "Name is required"),
  expenseDate: z.string().min(1, "Date is required"),
  amount: positiveMoneyInputSchema,
  remarks: z.string().optional().default(""),
});

export type ExpenseBodegaFormInput = z.infer<typeof expenseSchema>;

export type ExpenseBodegaListResult = {
  items: SerializedExpenseBodega[];
  total: number;
  totalAmount: number;
  page: number;
  limit: number;
  totalPages: number;
};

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

function buildExpenseFilter(
  filter: ExpenseBodegaFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange = parseDateRange(filter.startDate, filter.endDate);
  if (Object.keys(dateRange).length > 0) where.expenseDate = dateRange;
  if (filter.search) {
    const escaped = filter.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.name = { $regex: escaped, $options: "i" };
  }
  return where;
}

export async function listExpenseBodegasPaged({
  search = "",
  startDate = "",
  endDate = "",
  page = 1,
  limit = 50,
}: ExpenseBodegaFilter & {
  page?: number;
  limit?: number;
}): Promise<ExpenseBodegaListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildExpenseFilter({ search, startDate, endDate });
  const total = await ExpenseBodega.countDocuments(where);
  const docs = await ExpenseBodega.find(where)
    .sort({ expenseDate: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  const totals = await ExpenseBodega.aggregate<{
    _id: null;
    totalAmount: number;
  }>([
    { $match: where },
    { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
  ]);
  return {
    items: docs.map((d) => serializeExpenseBodega(d as never)),
    total,
    totalAmount: totals[0]?.totalAmount ?? 0,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function getExpenseBodega(
  id: string,
): Promise<SerializedExpenseBodega | null> {
  await requireUser(["admin", "manager", "cashier"]);
  if (!Types.ObjectId.isValid(id)) return null;
  await dbConnect();
  const doc = await ExpenseBodega.findById(id).lean();
  return doc ? serializeExpenseBodega(doc as never) : null;
}

export async function createExpenseBodega(
  input: ExpenseBodegaFormInput,
): Promise<SerializedExpenseBodega> {
  const user = await requireUser(["admin", "manager", "cashier"]);
  const data = expenseSchema.parse(input);
  await dbConnect();
  const expenseDate = new Date(data.expenseDate);
  if (Number.isNaN(expenseDate.getTime())) {
    throw new Error("Invalid expense date");
  }
  const doc = await ExpenseBodega.create({
    name: data.name.trim(),
    expenseDate,
    amount: data.amount,
    remarks: data.remarks ?? "",
    cashierId: user.id ? new Types.ObjectId(user.id) : null,
    cashierName: user.name,
  });
  revalidatePath("/expenses");
  return serializeExpenseBodega(doc.toObject() as never);
}

export async function updateExpenseBodega(
  id: string,
  input: ExpenseBodegaFormInput,
): Promise<SerializedExpenseBodega> {
  await requireUser(["admin", "manager", "cashier"]);
  if (!Types.ObjectId.isValid(id)) {
    throw new Error("Invalid expense id");
  }
  const data = expenseSchema.parse(input);
  await dbConnect();
  const expenseDate = new Date(data.expenseDate);
  if (Number.isNaN(expenseDate.getTime())) {
    throw new Error("Invalid expense date");
  }
  const doc = await ExpenseBodega.findByIdAndUpdate(
    id,
    {
      $set: {
        name: data.name.trim(),
        expenseDate,
        amount: data.amount,
        remarks: data.remarks ?? "",
      },
    },
    { new: true },
  ).lean();
  if (!doc) throw new Error("Expense not found");
  revalidatePath("/expenses");
  revalidatePath(`/expenses/${id}/edit`);
  return serializeExpenseBodega(doc as never);
}

export async function deleteExpenseBodega(id: string): Promise<void> {
  await requireUser(["admin", "manager"]);
  if (!Types.ObjectId.isValid(id)) return;
  await dbConnect();
  await ExpenseBodega.findByIdAndDelete(id);
  revalidatePath("/expenses");
}
