"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import {
  PRODUCT_UNITS,
  PURCHASE_DESTINATIONS,
  PURCHASE_STATUSES,
  type PurchaseStatus,
} from "@/lib/constants";
import { add, moneySchema, mul } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeDelivery } from "@/lib/serializers";
import Delivery from "@/models/Delivery";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import Supplier from "@/models/Supplier";
import type { SerializedDelivery } from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const deliveryItemSchema = z.object({
  productId: z.string().optional().default(""),
  productCode: z.string().optional().default(""),
  name: z.string().min(1, "Item name is required"),
  unit: z.enum(PRODUCT_UNITS).optional().default("piece"),
  destination: z.enum(PURCHASE_DESTINATIONS).optional().default("bodega"),
  orderedQuantity: z.coerce.number().min(0).default(0),
  receivedQuantity: z.coerce.number().min(0).default(0),
  unitCost: moneyInputSchema.default(0),
});

const schema = z.object({
  supplierId: z.string().optional().default(""),
  supplierName: z.string().min(1, "Supplier is required"),
  deliveryCode: z.string().optional().default(""),
  receiptNumber: z.string().optional().default(""),
  drNumber: z.string().optional().default(""),
  status: z.enum(PURCHASE_STATUSES).optional().default("pending_receiving"),
  items: z.array(deliveryItemSchema).optional().default([]),
  totalBags: z.coerce.number().min(0).default(0),
  totalKilos: z.coerce.number().min(0).default(0),
  totalPieces: z.coerce.number().min(0).default(0),
  totalAmount: moneyInputSchema.default(0),
  deliveryDate: z.string().min(1, "Delivery date is required"),
  remarks: z.string().optional().default(""),
});

export type DeliveryFormInput = z.input<typeof schema>;

const receiveItemSchema = z.object({
  index: z.coerce.number().int().min(0),
  receivedQuantity: z.coerce.number().min(0),
  unitCost: moneyInputSchema.optional(),
});

const receiveSchema = z.object({
  items: z.array(receiveItemSchema).min(1, "At least one item is required"),
  receivedDate: z.string().optional().default(""),
  status: z
    .enum(["received", "partial"])
    .optional()
    .default("received"),
});

export type DeliveryReceiveInput = z.input<typeof receiveSchema>;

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
  const branchId = await getActiveBranchId();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = { branchId, ...buildFilter({ dateFrom, dateTo, codeNumber, receiptNumber }) };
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
  const branchId = await getActiveBranchId();
  const where = { branchId, ...buildFilter(filter) };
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
  const branchId = await getActiveBranchId();
  const doc = await Delivery.findOne({ _id: id, branchId }).lean();
  return doc ? serializeDelivery(doc as never) : null;
}

function normalizeItems(items: z.infer<typeof deliveryItemSchema>[]) {
  return items.map((item) => {
    const orderedQuantity = Math.max(0, Number(item.orderedQuantity) || 0);
    const receivedQuantity = Math.max(0, Number(item.receivedQuantity) || 0);
    const unitCost = moneyInputSchema.parse(item.unitCost ?? 0);
    return {
      productId:
        item.productId && Types.ObjectId.isValid(item.productId)
          ? new Types.ObjectId(item.productId)
          : null,
      productCode: (item.productCode ?? "").trim(),
      name: item.name,
      unit: item.unit ?? "piece",
      destination: item.destination ?? "bodega",
      orderedQuantity,
      receivedQuantity,
      varianceQuantity: receivedQuantity - orderedQuantity,
      unitCost,
      subtotal: mul(unitCost, orderedQuantity),
    };
  });
}

function aggregateUnitTotals(
  items: ReturnType<typeof normalizeItems>,
): { totalBags: number; totalKilos: number; totalPieces: number } {
  let totalBags = 0;
  let totalKilos = 0;
  let totalPieces = 0;
  for (const item of items) {
    const qty = item.orderedQuantity;
    if (item.unit === "bag") totalBags += qty;
    else if (item.unit === "kilo") totalKilos += qty;
    else if (item.unit === "piece") totalPieces += qty;
  }
  return { totalBags, totalKilos, totalPieces };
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
    const items = normalizeItems(data.items);
    const computedTotal = add(...items.map((item) => item.subtotal));
    const unitTotals = aggregateUnitTotals(items);
    const branchId = await getActiveBranchId();
    const doc = await Delivery.create({
      supplier: supplier.id,
      supplierName: supplier.name,
      deliveryCode: data.deliveryCode,
      receiptNumber: data.receiptNumber,
      drNumber: data.drNumber.trim(),
      status: data.status,
      items,
      totalBags: items.length > 0 ? unitTotals.totalBags : data.totalBags,
      totalKilos: items.length > 0 ? unitTotals.totalKilos : data.totalKilos,
      totalPieces:
        items.length > 0 ? unitTotals.totalPieces : data.totalPieces,
      totalAmount: items.length > 0 ? computedTotal : data.totalAmount,
      deliveryDate,
      remarks: data.remarks,
      branchId,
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
    const items = normalizeItems(data.items);
    const computedTotal = add(...items.map((item) => item.subtotal));
    const unitTotals = aggregateUnitTotals(items);
    existing.supplier = supplier.id;
    existing.supplierName = supplier.name;
    existing.deliveryCode = data.deliveryCode;
    existing.receiptNumber = data.receiptNumber;
    existing.drNumber = data.drNumber.trim();
    if (
      existing.status !== "received" &&
      existing.status !== "partial"
    ) {
      existing.status = data.status;
    }
    existing.items = items;
    existing.totalBags =
      items.length > 0 ? unitTotals.totalBags : data.totalBags;
    existing.totalKilos =
      items.length > 0 ? unitTotals.totalKilos : data.totalKilos;
    existing.totalPieces =
      items.length > 0 ? unitTotals.totalPieces : data.totalPieces;
    existing.totalAmount = items.length > 0 ? computedTotal : data.totalAmount;
    existing.deliveryDate = deliveryDate;
    existing.remarks = data.remarks;
    await existing.save();
    revalidatePath("/deliveries");
    return { ok: true, delivery: serializeDelivery(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update delivery") };
  }
}

export async function receiveDelivery(
  id: string,
  input: DeliveryReceiveInput,
): Promise<DeliveryMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const data = receiveSchema.parse(input);
    await dbConnect();
    let result: SerializedDelivery | null = null;
    let notFound = false;
    let conflictError: string | null = null;

    await withOptionalTransaction(async (session) => {
      const delivery = await Delivery.findById(id).session(session);
      if (!delivery) {
        notFound = true;
        return;
      }
      if (
        delivery.status === "received" ||
        delivery.status === "cancelled"
      ) {
        conflictError = `Delivery is already ${delivery.status}`;
        return;
      }

      const receivedDate =
        data.receivedDate &&
        !Number.isNaN(new Date(data.receivedDate).getTime())
          ? new Date(data.receivedDate)
          : new Date();
      const reference =
        delivery.drNumber || delivery.deliveryCode || String(delivery._id);

      let hasShortage = false;
      let totalAmount = 0;

      for (const update of data.items) {
        const item = delivery.items[update.index];
        if (!item) throw new Error(`Item ${update.index} not found in delivery`);
        const ordered = item.orderedQuantity ?? 0;
        const received = Math.max(
          0,
          Math.floor(Number(update.receivedQuantity) || 0),
        );
        const unitCost = moneyInputSchema.parse(
          update.unitCost ?? item.unitCost ?? 0,
        );
        item.receivedQuantity = received;
        item.varianceQuantity = received - ordered;
        item.unitCost = unitCost;
        item.subtotal = mul(unitCost, ordered);
        totalAmount += mul(unitCost, ordered);
        if (received < ordered) hasShortage = true;
        if (item.productId && received > 0) {
          const productId =
            item.productId instanceof Types.ObjectId
              ? item.productId
              : new Types.ObjectId(String(item.productId));
          const product = await Product.findById(productId).session(session);
          if (!product) {
            throw new Error(`Product not found for "${item.name}"`);
          }
          const previousStock = product.stock;
          product.stock = previousStock + received;
          product.cost = unitCost;
          if (product.stock > 0 && !product.available) product.available = true;
          await product.save(sessionOptions(session));
          await InventoryLog.create(
            [
              {
                productId: product._id,
                productName: product.name,
                action: "stock-in",
                quantity: received,
                previousStock,
                newStock: product.stock,
                reason: `Receiving DR ${reference}`,
                userId: user.id || null,
                userName: user.name,
                branchId: product.branchId,
              },
            ],
            sessionOptions(session),
          );
        }
      }

      const finalStatus: PurchaseStatus = hasShortage ? "partial" : "received";
      delivery.status = data.status === "partial" ? "partial" : finalStatus;
      delivery.receivedDate = receivedDate;
      delivery.receivedBy = user.id ? new Types.ObjectId(user.id) : null;
      delivery.receivedByName = user.name;
      if (delivery.items.length > 0) delivery.totalAmount = totalAmount;
      await delivery.save(sessionOptions(session));
      result = serializeDelivery(delivery.toObject() as never);
    });

    if (notFound || !result) {
      return {
        ok: false,
        error: conflictError ?? "Delivery not found",
      };
    }
    revalidatePath("/deliveries");
    revalidatePath("/inventory");
    revalidatePath("/products");
    return { ok: true, delivery: result };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to receive delivery"),
    };
  }
}

export async function deleteDelivery(
  id: string,
): Promise<DeliveryDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const branchId = await getActiveBranchId();
    await Delivery.findOneAndDelete({ _id: id, branchId });
    revalidatePath("/deliveries");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete delivery") };
  }
}
