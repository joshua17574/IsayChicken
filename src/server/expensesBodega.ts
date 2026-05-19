"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/constants";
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
  category: z.enum(EXPENSE_CATEGORIES).default("Other"),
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

export type ExpenseBodegaMutationResult =
  | { ok: true; expense: SerializedExpenseBodega }
  | { ok: false; error: string };

export type ExpenseBodegaDeleteResult =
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

function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return (
    typeof value === "string" &&
    (EXPENSE_CATEGORIES as readonly string[]).includes(value)
  );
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
  if (filter.category && isExpenseCategory(filter.category)) {
    where.category = filter.category;
  }
  return where;
}

export async function listExpenseBodegasPaged({
  search = "",
  category = "",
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
  const where = buildExpenseFilter({ search, category, startDate, endDate });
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
): Promise<ExpenseBodegaMutationResult> {
  try {
    const user = await requireUser(["admin", "manager", "cashier"]);
    const data = expenseSchema.parse(input);
    await dbConnect();
    const expenseDate = new Date(data.expenseDate);
    if (Number.isNaN(expenseDate.getTime())) {
      return { ok: false, error: "Invalid expense date" };
    }
    const doc = await ExpenseBodega.create({
      name: data.name.trim(),
      category: data.category,
      expenseDate,
      amount: data.amount,
      remarks: data.remarks ?? "",
      cashierId: user.id ? new Types.ObjectId(user.id) : null,
      cashierName: user.name,
    });
    revalidatePath("/expenses");
    return { ok: true, expense: serializeExpenseBodega(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create expense") };
  }
}

export async function updateExpenseBodega(
  id: string,
  input: ExpenseBodegaFormInput,
): Promise<ExpenseBodegaMutationResult> {
  try {
    await requireUser(["admin", "manager", "cashier"]);
    if (!Types.ObjectId.isValid(id)) {
      return { ok: false, error: "Invalid expense id" };
    }
    const data = expenseSchema.parse(input);
    await dbConnect();
    const expenseDate = new Date(data.expenseDate);
    if (Number.isNaN(expenseDate.getTime())) {
      return { ok: false, error: "Invalid expense date" };
    }
    const doc = await ExpenseBodega.findByIdAndUpdate(
      id,
      {
        $set: {
          name: data.name.trim(),
          category: data.category,
          expenseDate,
          amount: data.amount,
          remarks: data.remarks ?? "",
        },
      },
      { new: true },
    ).lean();
    if (!doc) return { ok: false, error: "Expense not found" };
    revalidatePath("/expenses");
    revalidatePath(`/expenses/${id}/edit`);
    return { ok: true, expense: serializeExpenseBodega(doc as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update expense") };
  }
}

export async function deleteExpenseBodega(
  id: string,
): Promise<ExpenseBodegaDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    if (!Types.ObjectId.isValid(id)) return { ok: true };
    await dbConnect();
    await ExpenseBodega.findByIdAndDelete(id);
    revalidatePath("/expenses");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete expense") };
  }
}
