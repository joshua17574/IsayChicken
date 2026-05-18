"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { moneySchema } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import { serializeDelivery } from "@/lib/serializers";
import Delivery from "@/models/Delivery";
import Supplier from "@/models/Supplier";
import type { SerializedDelivery } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const schema = z.object({
  supplierId: z.string().optional().default(""),
  supplierName: z.string().min(1, "Supplier is required"),
  deliveryCode: z.string().optional().default(""),
  receiptNumber: z.string().optional().default(""),
  totalBags: z.coerce.number().min(0).default(0),
  totalKilos: z.coerce.number().min(0).default(0),
  totalPieces: z.coerce.number().min(0).default(0),
  totalAmount: moneyInputSchema.default(0),
  deliveryDate: z.string().min(1, "Delivery date is required"),
  remarks: z.string().optional().default(""),
});

export type DeliveryFormInput = z.infer<typeof schema>;

export type DeliveryFilter = {
  dateFrom?: string;
  dateTo?: string;
  codeNumber?: string;
  receiptNumber?: string;
};

export type DeliveryListResult = {
  items: SerializedDelivery[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type DeliverySummary = {
  filteredDeliveries: number;
  totalBags: number;
  totalKilos: number;
  totalPieces: number;
  totalAmount: number;
};

export type DeliveryMutationResult =
  | { ok: true; delivery: SerializedDelivery }
  | { ok: false; error: string };

export type DeliveryDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildFilter(filter: DeliveryFilter): Record<string, unknown> {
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
  if (Object.keys(dateRange).length > 0) where.deliveryDate = dateRange;
  if (filter.codeNumber) {
    where.deliveryCode = {
      $regex: escapeRegex(filter.codeNumber),
      $options: "i",
    };
  }
  if (filter.receiptNumber) {
    where.receiptNumber = {
      $regex: escapeRegex(filter.receiptNumber),
      $options: "i",
    };
  }
  return where;
}

export async function listDeliveriesPaged({
  dateFrom = "",
  dateTo = "",
  codeNumber = "",
  receiptNumber = "",
  page = 1,
  limit = 50,
}: DeliveryFilter & {
  page?: number;
  limit?: number;
}): Promise<DeliveryListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildFilter({ dateFrom, dateTo, codeNumber, receiptNumber });
  const total = await Delivery.countDocuments(where);
  const docs = await Delivery.find(where)
    .sort({ deliveryDate: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeDelivery(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function summarizeDeliveries(
  filter: DeliveryFilter,
): Promise<DeliverySummary> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const where = buildFilter(filter);
  const result = await Delivery.aggregate<{
    _id: null;
    filteredDeliveries: number;
    totalBags: number;
    totalKilos: number;
    totalPieces: number;
    totalAmount: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: null,
        filteredDeliveries: { $sum: 1 },
        totalBags: { $sum: "$totalBags" },
        totalKilos: { $sum: "$totalKilos" },
        totalPieces: { $sum: "$totalPieces" },
        totalAmount: { $sum: "$totalAmount" },
      },
    },
  ]);
  const summary = result[0];
  return {
    filteredDeliveries: summary?.filteredDeliveries ?? 0,
    totalBags: summary?.totalBags ?? 0,
    totalKilos: summary?.totalKilos ?? 0,
    totalPieces: summary?.totalPieces ?? 0,
    totalAmount: summary?.totalAmount ?? 0,
  };
}

async function resolveSupplier(input: {
  supplierId?: string;
  supplierName: string;
}): Promise<{ id: Types.ObjectId | null; name: string }> {
  if (input.supplierId && Types.ObjectId.isValid(input.supplierId)) {
    const supplier = await Supplier.findById(input.supplierId).lean();
    if (supplier) {
      return {
        id: new Types.ObjectId(input.supplierId),
        name: supplier.name,
      };
    }
  }
  const name = input.supplierName.trim();
  if (!name) throw new Error("Supplier is required");
  return { id: null, name };
}

export async function getDelivery(
  id: string,
): Promise<SerializedDelivery | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await Delivery.findById(id).lean();
  return doc ? serializeDelivery(doc as never) : null;
}

export async function createDelivery(
  input: DeliveryFormInput,
): Promise<DeliveryMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const supplier = await resolveSupplier({
      supplierId: data.supplierId,
      supplierName: data.supplierName,
    });
    const deliveryDate = new Date(`${data.deliveryDate}T00:00:00.000Z`);
    if (Number.isNaN(deliveryDate.getTime())) {
      return { ok: false, error: "Invalid delivery date" };
    }
    const doc = await Delivery.create({
      supplier: supplier.id,
      supplierName: supplier.name,
      deliveryCode: data.deliveryCode,
      receiptNumber: data.receiptNumber,
      totalBags: data.totalBags,
      totalKilos: data.totalKilos,
      totalPieces: data.totalPieces,
      totalAmount: data.totalAmount,
      deliveryDate,
      remarks: data.remarks,
    });
    revalidatePath("/deliveries");
    return { ok: true, delivery: serializeDelivery(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create delivery") };
  }
}

export async function updateDelivery(
  id: string,
  input: DeliveryFormInput,
): Promise<DeliveryMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const existing = await Delivery.findById(id);
    if (!existing) return { ok: false, error: "Delivery not found" };
    const supplier = await resolveSupplier({
      supplierId: data.supplierId,
      supplierName: data.supplierName,
    });
    const deliveryDate = new Date(`${data.deliveryDate}T00:00:00.000Z`);
    if (Number.isNaN(deliveryDate.getTime())) {
      return { ok: false, error: "Invalid delivery date" };
    }
    existing.supplier = supplier.id;
    existing.supplierName = supplier.name;
    existing.deliveryCode = data.deliveryCode;
    existing.receiptNumber = data.receiptNumber;
    existing.totalBags = data.totalBags;
    existing.totalKilos = data.totalKilos;
    existing.totalPieces = data.totalPieces;
    existing.totalAmount = data.totalAmount;
    existing.deliveryDate = deliveryDate;
    existing.remarks = data.remarks;
    await existing.save();
    revalidatePath("/deliveries");
    return { ok: true, delivery: serializeDelivery(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update delivery") };
  }
}

export async function deleteDelivery(
  id: string,
): Promise<DeliveryDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    await Delivery.findByIdAndDelete(id);
    revalidatePath("/deliveries");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete delivery") };
  }
}
