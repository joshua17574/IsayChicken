"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { add, moneySchema, mul } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializePurchaseBatch } from "@/lib/serializers";
import PurchaseBatch from "@/models/PurchaseBatch";
import type { SerializedPurchaseBatch } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const itemSchema = z.object({
  name: z.string().min(1, "Item name is required"),
  quantity: z.coerce.number().min(0),
  unitPrice: moneyInputSchema,
});

const schema = z.object({
  date: z.string().min(1, "Date is required"),
  items: z.array(itemSchema).min(1, "At least one item is required"),
  notes: z.string().optional().default(""),
});

export type PurchaseBatchFormInput = z.infer<typeof schema>;

export type PurchaseFilter = {
  dateFrom?: string;
  dateTo?: string;
  minTotal?: number;
  maxTotal?: number;
};

export type PurchaseListResult = {
  items: SerializedPurchaseBatch[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type PurchaseSummary = {
  filteredBatches: number;
  totalItems: number;
  grandTotal: number;
};

export type PurchaseMutationResult =
  | { ok: true; batch: SerializedPurchaseBatch }
  | { ok: false; error: string };

export type PurchaseDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function buildFilter(filter: PurchaseFilter): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange: Record<string, Date> = {};
  if (filter.dateFrom) {
    const from = new Date(`${filter.dateFrom}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) dateRange.$gte = from;
  }
  if (filter.dateTo) {
    const to = new Date(`${filter.dateTo}T23:59:59.999Z`);
    if (!Number.isNaN(to.getTime())) dateRange.$lte = to;
  }
  if (Object.keys(dateRange).length > 0) where.date = dateRange;
  const totalRange: Record<string, number> = {};
  if (typeof filter.minTotal === "number" && Number.isFinite(filter.minTotal)) {
    totalRange.$gte = filter.minTotal;
  }
  if (typeof filter.maxTotal === "number" && Number.isFinite(filter.maxTotal)) {
    totalRange.$lte = filter.maxTotal;
  }
  if (Object.keys(totalRange).length > 0) where.totalAmount = totalRange;
  return where;
}

function computeTotals(items: { quantity: number; unitPrice: number }[]) {
  let totalItems = 0;
  const normalized = items.map((item) => {
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = moneyInputSchema.parse(item.unitPrice);
    const subtotal = mul(unitPrice, quantity);
    totalItems += quantity;
    return { quantity, unitPrice, subtotal };
  });
  return {
    totalItems,
    totalAmount: add(...normalized.map((item) => item.subtotal)),
    normalized,
  };
}

export async function listPurchaseBatchesPaged({
  dateFrom = "",
  dateTo = "",
  minTotal,
  maxTotal,
  page = 1,
  limit = 25,
}: PurchaseFilter & {
  page?: number;
  limit?: number;
}): Promise<PurchaseListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 25));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildFilter({ dateFrom, dateTo, minTotal, maxTotal });
  const total = await PurchaseBatch.countDocuments(where);
  const docs = await PurchaseBatch.find(where)
    .sort({ date: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializePurchaseBatch(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function summarizePurchaseBatches(
  filter: PurchaseFilter,
): Promise<PurchaseSummary> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const where = buildFilter(filter);
  const result = await PurchaseBatch.aggregate<{
    _id: null;
    filteredBatches: number;
    totalItems: number;
    grandTotal: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: null,
        filteredBatches: { $sum: 1 },
        totalItems: { $sum: "$totalItems" },
        grandTotal: { $sum: "$totalAmount" },
      },
    },
  ]);
  const summary = result[0];
  return {
    filteredBatches: summary?.filteredBatches ?? 0,
    totalItems: summary?.totalItems ?? 0,
    grandTotal: summary?.grandTotal ?? 0,
  };
}

export async function getPurchaseBatch(
  id: string,
): Promise<SerializedPurchaseBatch | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await PurchaseBatch.findById(id).lean();
  return doc ? serializePurchaseBatch(doc as never) : null;
}

export async function createPurchaseBatch(
  input: PurchaseBatchFormInput,
): Promise<PurchaseMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const date = new Date(`${data.date}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: "Invalid date" };
    }
    const { totalItems, totalAmount, normalized } = computeTotals(data.items);
    const items = normalized.map((computed, idx) => {
      const item = data.items[idx];
      if (!item) throw new Error("Purchase item was not normalized");
      return {
        name: item.name,
        quantity: computed.quantity,
        unitPrice: computed.unitPrice,
        subtotal: computed.subtotal,
      };
    });
    const doc = await PurchaseBatch.create({
      date,
      items,
      totalItems,
      totalAmount,
      notes: data.notes,
    });
    revalidatePath("/purchases");
    return { ok: true, batch: serializePurchaseBatch(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create purchase batch") };
  }
}

export async function updatePurchaseBatch(
  id: string,
  input: PurchaseBatchFormInput,
): Promise<PurchaseMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const existing = await PurchaseBatch.findById(id);
    if (!existing) return { ok: false, error: "Purchase batch not found" };
    const date = new Date(`${data.date}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: "Invalid date" };
    }
    const { totalItems, totalAmount, normalized } = computeTotals(data.items);
    existing.date = date;
    existing.items = normalized.map((computed, idx) => {
      const item = data.items[idx];
      if (!item) throw new Error("Purchase item was not normalized");
      return {
        name: item.name,
        quantity: computed.quantity,
        unitPrice: computed.unitPrice,
        subtotal: computed.subtotal,
      };
    });
    existing.totalItems = totalItems;
    existing.totalAmount = totalAmount;
    existing.notes = data.notes;
    await existing.save();
    revalidatePath("/purchases");
    return { ok: true, batch: serializePurchaseBatch(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update purchase batch") };
  }
}

export async function deletePurchaseBatch(
  id: string,
): Promise<PurchaseDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    await PurchaseBatch.findByIdAndDelete(id);
    revalidatePath("/purchases");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete purchase batch") };
  }
}
