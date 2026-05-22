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
  type PurchaseDestination,
  type PurchaseStatus,
  purchaseDestinationToProductType,
} from "@/lib/constants";
import { add, moneySchema, mul } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializePurchaseBatch } from "@/lib/serializers";
import Category from "@/models/Category";
import InventoryLog from "@/models/InventoryLog";
import Product, { type ProductDoc } from "@/models/Product";
import PurchaseBatch from "@/models/PurchaseBatch";
import Supplier from "@/models/Supplier";
import type { SerializedPurchaseBatch } from "@/types";
import { inferFlagsForType } from "@/server/products-shared";
import type { ClientSession, HydratedDocument } from "mongoose";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const itemSchema = z.object({
  productId: z.string().optional().default(""),
  productCode: z.string().optional().default(""),
  name: z.string().min(1, "Item name is required"),
  unit: z.enum(PRODUCT_UNITS).optional().default("piece"),
  destination: z.enum(PURCHASE_DESTINATIONS).optional().default("bodega"),
  orderedQuantity: z.coerce.number().min(0).optional(),
  receivedQuantity: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().min(0).optional(),
  unitPrice: moneyInputSchema.optional(),
  unitCost: moneyInputSchema.optional(),
});

const schema = z.object({
  date: z.string().min(1, "Date is required"),
  supplierId: z.string().optional().default(""),
  supplierName: z.string().optional().default(""),
  drNumber: z.string().optional().default(""),
  deliveryCode: z.string().optional().default(""),
  receiptNumber: z.string().optional().default(""),
  status: z.enum(PURCHASE_STATUSES).optional().default("pending_receiving"),
  items: z.array(itemSchema).min(1, "At least one item is required"),
  totalBags: z.coerce.number().min(0).optional().default(0),
  totalKilos: z.coerce.number().min(0).optional().default(0),
  totalPieces: z.coerce.number().min(0).optional().default(0),
  notes: z.string().optional().default(""),
  remarks: z.string().optional().default(""),
});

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

export type PurchaseReceiveInput = z.input<typeof receiveSchema>;

export type PurchaseBatchFormInput = z.input<typeof schema>;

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

function normalizeItem(item: z.infer<typeof itemSchema>) {
  const orderedQuantity = Math.max(
    0,
    Number(item.orderedQuantity ?? item.quantity ?? 0) || 0,
  );
  const receivedQuantity = Math.max(
    0,
    Number(item.receivedQuantity ?? 0) || 0,
  );
  const unitCost = moneyInputSchema.parse(item.unitCost ?? item.unitPrice ?? 0);
  const unitPrice = moneyInputSchema.parse(item.unitPrice ?? item.unitCost ?? 0);
  const subtotal = mul(unitCost, orderedQuantity);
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
    quantity: orderedQuantity,
    unitPrice,
    unitCost,
    subtotal,
  };
}

function computeTotals(items: z.infer<typeof itemSchema>[]) {
  const normalized = items.map(normalizeItem);
  const totalItems = normalized.reduce(
    (sum, item) => sum + item.orderedQuantity,
    0,
  );
  return {
    totalItems,
    totalAmount: add(...normalized.map((item) => item.subtotal)),
    normalized,
  };
}

async function resolvePurchaseSupplier(input: {
  supplierId?: string;
  supplierName?: string;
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
  const name = (input.supplierName ?? "").trim();
  return { id: null, name };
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
  const branchId = await getActiveBranchId();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 25));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = { branchId, ...buildFilter({ dateFrom, dateTo, minTotal, maxTotal }) };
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
  const branchId = await getActiveBranchId();
  const where = { branchId, ...buildFilter(filter) };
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
  const branchId = await getActiveBranchId();
  const doc = await PurchaseBatch.findOne({ _id: id, branchId }).lean();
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
    const supplier = await resolvePurchaseSupplier({
      supplierId: data.supplierId,
      supplierName: data.supplierName,
    });
    const branchId = await getActiveBranchId();

    // When the form is submitted with status="received", run the same
    // receive flow used by the "Receive" button so each line lands in the
    // bodega / grocery stock-movement views with InventoryLog stock-in
    // entries. We persist the batch as a draft first because
    // receivePurchaseBatch rejects batches that are already finalized.
    const autoReceive = data.status === "received";
    const doc = await PurchaseBatch.create({
      date,
      supplierId: supplier.id,
      supplierName: supplier.name,
      drNumber: data.drNumber.trim(),
      deliveryCode: data.deliveryCode.trim(),
      receiptNumber: data.receiptNumber.trim(),
      status: autoReceive ? "draft" : data.status,
      items: normalized,
      totalItems,
      totalBags: data.totalBags,
      totalKilos: data.totalKilos,
      totalPieces: data.totalPieces,
      totalAmount,
      notes: data.notes,
      remarks: data.remarks,
      branchId,
    });

    if (autoReceive) {
      const receiveResult = await receivePurchaseBatch(String(doc._id), {
        receivedDate: data.date,
        status: "received",
        items: normalized.map((line, idx) => ({
          index: idx,
          receivedQuantity: line.orderedQuantity,
          unitCost: line.unitCost,
        })),
      });
      if (!receiveResult.ok) {
        await PurchaseBatch.findByIdAndDelete(doc._id);
        return receiveResult;
      }
      return { ok: true, batch: receiveResult.batch };
    }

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
    const supplier = await resolvePurchaseSupplier({
      supplierId: data.supplierId,
      supplierName: data.supplierName,
    });
    existing.date = date;
    existing.supplierId = supplier.id;
    existing.supplierName = supplier.name;
    existing.drNumber = data.drNumber.trim();
    existing.deliveryCode = data.deliveryCode.trim();
    existing.receiptNumber = data.receiptNumber.trim();
    if (
      existing.status !== "received" &&
      existing.status !== "partial"
    ) {
      existing.status = data.status;
    }
    existing.items = normalized;
    existing.totalItems = totalItems;
    existing.totalBags = data.totalBags;
    existing.totalKilos = data.totalKilos;
    existing.totalPieces = data.totalPieces;
    existing.totalAmount = totalAmount;
    existing.notes = data.notes;
    existing.remarks = data.remarks;
    await existing.save();
    revalidatePath("/purchases");
    return { ok: true, batch: serializePurchaseBatch(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update purchase batch") };
  }
}

/**
 * Resolve (or auto-create) the Product that a received purchase line item
 * should land in. Purchases can be entered free-form (just a name and code),
 * so when a line item is received we need to make sure a matching Product
 * exists — otherwise the stock-in is invisible to the bodega / grocery stock
 * movement views, which key entirely off products.
 *
 * Resolution order:
 *   1. The line's `productId`, if set.
 *   2. A product with the same `productCode` in the active branch.
 *   3. A product with the same `name` (case-insensitive) in the active branch.
 *   4. A freshly created product, with `productType` derived from the line's
 *      `destination` (bodega → raw, grocery → finished).
 */
async function resolveOrCreateProductForReceive(
  item: {
    productId?: Types.ObjectId | string | null;
    productCode?: string;
    name: string;
    unit?: string;
    destination?: PurchaseDestination;
  },
  unitCost: number,
  branchId: string,
  session: ClientSession | null,
): Promise<HydratedDocument<ProductDoc>> {
  if (item.productId) {
    const productId =
      item.productId instanceof Types.ObjectId
        ? item.productId
        : new Types.ObjectId(String(item.productId));
    const existing = await Product.findById(productId).session(session);
    if (existing) return existing;
  }

  const trimmedCode = (item.productCode ?? "").trim();
  if (trimmedCode) {
    const byCode = await Product.findOne({
      branchId,
      productCode: trimmedCode,
    }).session(session);
    if (byCode) return byCode;
  }

  const trimmedName = item.name.trim();
  const nameRegex = new RegExp(
    `^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
    "i",
  );
  const byName = await Product.findOne({
    branchId,
    name: nameRegex,
  }).session(session);
  if (byName) return byName;

  const destination: PurchaseDestination = item.destination ?? "bodega";
  const productType = purchaseDestinationToProductType(destination);
  const flags = inferFlagsForType(productType);
  const category = destination === "grocery" ? "Grocery" : "Bodega";

  // Make sure the auto-created category exists so the category filters on
  // the Products page surface it without needing a manual admin step.
  await Category.updateOne(
    { name: category },
    { $setOnInsert: { name: category, active: true } },
    { upsert: true, ...sessionOptions(session) },
  );

  const [created] = await Product.create(
    [
      {
        name: trimmedName,
        productCode: trimmedCode,
        category,
        productType,
        unit: (item.unit as ProductDoc["unit"]) ?? "piece",
        isRawMaterial: flags.isRawMaterial,
        isFinishedGood: flags.isFinishedGood,
        price: unitCost,
        cost: unitCost,
        stock: 0,
        lowStockAlert: 0,
        available: true,
        branchId,
      },
    ],
    sessionOptions(session),
  );
  if (!created) {
    throw new Error(`Failed to create product for "${trimmedName}"`);
  }
  return created;
}

export async function receivePurchaseBatch(
  id: string,
  input: PurchaseReceiveInput,
): Promise<PurchaseMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const data = receiveSchema.parse(input);
    await dbConnect();
    const branchId = await getActiveBranchId();
    let result: SerializedPurchaseBatch | null = null;
    let notFound = false;
    let conflictError: string | null = null;

    await withOptionalTransaction(async (session) => {
      const batch = await PurchaseBatch.findById(id).session(session);
      if (!batch) {
        notFound = true;
        return;
      }
      if (batch.status === "received" || batch.status === "cancelled") {
        conflictError = `Purchase batch is already ${batch.status}`;
        return;
      }

      const receivedDate =
        data.receivedDate && !Number.isNaN(new Date(data.receivedDate).getTime())
          ? new Date(data.receivedDate)
          : new Date();

      let hasShortage = false;
      let totalAmount = 0;
      const drNumber = batch.drNumber || String(batch._id);

      for (const update of data.items) {
        const item = batch.items[update.index];
        if (!item) throw new Error(`Item ${update.index} not found in batch`);
        const ordered = item.orderedQuantity ?? item.quantity ?? 0;
        const received = Math.max(0, Math.floor(Number(update.receivedQuantity) || 0));
        const unitCost = moneyInputSchema.parse(
          update.unitCost ?? item.unitCost ?? item.unitPrice ?? 0,
        );
        item.receivedQuantity = received;
        item.varianceQuantity = received - ordered;
        item.unitCost = unitCost;
        if (!item.unitPrice) item.unitPrice = unitCost;
        item.subtotal = mul(unitCost, ordered);
        totalAmount += mul(unitCost, ordered);
        if (received < ordered) hasShortage = true;
        if (received > 0) {
          const product = await resolveOrCreateProductForReceive(
            item,
            unitCost,
            batch.branchId ?? branchId,
            session,
          );
          // Keep the batch line in sync with the resolved product so future
          // edits / reports can reach back to the same Product record.
          item.productId = product._id;
          if (!item.productCode && product.productCode) {
            item.productCode = product.productCode;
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
                reason: `Receiving DR ${drNumber}`,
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
      batch.status = data.status === "partial" ? "partial" : finalStatus;
      batch.receivedDate = receivedDate;
      batch.receivedBy = user.id ? new Types.ObjectId(user.id) : null;
      batch.receivedByName = user.name;
      batch.totalAmount = totalAmount;
      await batch.save(sessionOptions(session));
      result = serializePurchaseBatch(batch.toObject() as never);
    });

    if (notFound || !result) {
      return {
        ok: false,
        error: conflictError ?? "Purchase batch not found",
      };
    }
    revalidatePath("/purchases");
    revalidatePath("/inventory");
    revalidatePath("/products");
    return { ok: true, batch: result };
  } catch (err) {
    return {
      ok: false,
      error: mutationErrorMessage(err, "Failed to receive purchase batch"),
    };
  }
}

export async function deletePurchaseBatch(
  id: string,
): Promise<PurchaseDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const branchId = await getActiveBranchId();
    await PurchaseBatch.findOneAndDelete({ _id: id, branchId });
    revalidatePath("/purchases");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete purchase batch") };
  }
}
