"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { PRODUCT_UNITS } from "@/lib/constants";
import { add, moneySchema, mul } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import {
  serializeSliceRecord,
  serializeStandardPack,
} from "@/lib/serializers";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import SliceRecord from "@/models/SliceRecord";
import StandardPack from "@/models/StandardPack";
import type {
  SerializedSliceDailySummary,
  SerializedSliceRecord,
  SerializedStandardPack,
} from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

const outputSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Output product is required"),
  quantityProduced: z.coerce.number().min(0).default(0),
  unit: z.enum(PRODUCT_UNITS).optional().default("piece"),
});

const sliceSchema = z.object({
  productionNumber: z.string().optional().default(""),
  mainProductId: z.string().optional().default(""),
  mainProductName: z.string().min(1, "Main product is required"),
  slicedProductId: z.string().optional().default(""),
  slicedProductName: z.string().min(1, "Sliced product is required"),
  quantityToSlice: z.coerce.number().min(0).default(0),
  actualSlicedPcs: z.coerce.number().min(0).default(0),
  standardPacking: z.coerce.number().min(0).default(0),
  actualPacks: z.coerce.number().min(0).default(0),
  variance: z.coerce.number().default(0),
  kilos: z.coerce.number().min(0).default(0),
  bags: z.coerce.number().min(0).default(0),
  butal: z.coerce.number().min(0).default(0),
  marinadeCost: moneyInputSchema.default(0),
  packagingCost: moneyInputSchema.default(0),
  laborCost: moneyInputSchema.default(0),
  otherCost: moneyInputSchema.default(0),
  outputs: z.array(outputSchema).optional().default([]),
  slicingDate: z.string().min(1, "Slicing date is required"),
});

export type SliceRecordFormInput = z.input<typeof sliceSchema>;

export type SliceRecordFilter = {
  startDate?: string;
  endDate?: string;
  slicedProductId?: string;
};

export type SliceRecordListResult = {
  items: SerializedSliceRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type SliceRecordTotals = {
  count: number;
  quantityToSlice: number;
  actualSlicedPcs: number;
  actualPacks: number;
  variance: number;
  kilos: number;
  bags: number;
};

export type SliceRecordMutationResult =
  | { ok: true; record: SerializedSliceRecord }
  | { ok: false; error: string };

export type SliceRecordDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

export type StandardPackMutationResult =
  | { ok: true; pack: SerializedStandardPack }
  | { ok: false; error: string };

export type StandardPackDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

function buildSliceFilter(
  filter: SliceRecordFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange: Record<string, Date> = {};
  if (filter.startDate) {
    const from = new Date(`${filter.startDate}T00:00:00.000Z`);
    if (!Number.isNaN(from.getTime())) dateRange.$gte = from;
  }
  if (filter.endDate) {
    const to = new Date(`${filter.endDate}T23:59:59.999Z`);
    if (!Number.isNaN(to.getTime())) dateRange.$lte = to;
  }
  if (Object.keys(dateRange).length > 0) where.slicingDate = dateRange;
  if (filter.slicedProductId && Types.ObjectId.isValid(filter.slicedProductId)) {
    where.slicedProduct = new Types.ObjectId(filter.slicedProductId);
  }
  return where;
}

export async function listSliceRecordsPaged({
  startDate = "",
  endDate = "",
  slicedProductId = "",
  page = 1,
  limit = 50,
}: SliceRecordFilter & {
  page?: number;
  limit?: number;
}): Promise<SliceRecordListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildSliceFilter({ startDate, endDate, slicedProductId });
  const total = await SliceRecord.countDocuments(where);
  const docs = await SliceRecord.find(where)
    .sort({ slicingDate: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeSliceRecord(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function summarizeSliceRecords(
  filter: SliceRecordFilter,
): Promise<SliceRecordTotals> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const where = buildSliceFilter(filter);
  const result = await SliceRecord.aggregate<{
    _id: null;
    count: number;
    quantityToSlice: number;
    actualSlicedPcs: number;
    actualPacks: number;
    variance: number;
    kilos: number;
    bags: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        quantityToSlice: { $sum: "$quantityToSlice" },
        actualSlicedPcs: { $sum: "$actualSlicedPcs" },
        actualPacks: { $sum: "$actualPacks" },
        variance: { $sum: "$variance" },
        kilos: { $sum: "$kilos" },
        bags: { $sum: "$bags" },
      },
    },
  ]);
  const summary = result[0];
  return {
    count: summary?.count ?? 0,
    quantityToSlice: summary?.quantityToSlice ?? 0,
    actualSlicedPcs: summary?.actualSlicedPcs ?? 0,
    actualPacks: summary?.actualPacks ?? 0,
    variance: summary?.variance ?? 0,
    kilos: summary?.kilos ?? 0,
    bags: summary?.bags ?? 0,
  };
}

export async function listSliceDailySummary(
  filter: SliceRecordFilter,
): Promise<SerializedSliceDailySummary[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const where = buildSliceFilter(filter);
  const rows = await SliceRecord.aggregate<{
    _id: {
      date: string;
      slicedProduct: Types.ObjectId | null;
      slicedProductName: string;
    };
    totalQuantityToSlice: number;
    totalActualSlicedPcs: number;
    totalActualPacks: number;
    totalVariance: number;
    totalKilos: number;
    totalBags: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: {
          date: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$slicingDate",
              timezone: "UTC",
            },
          },
          slicedProduct: "$slicedProduct",
          slicedProductName: "$slicedProductName",
        },
        totalQuantityToSlice: { $sum: "$quantityToSlice" },
        totalActualSlicedPcs: { $sum: "$actualSlicedPcs" },
        totalActualPacks: { $sum: "$actualPacks" },
        totalVariance: { $sum: "$variance" },
        totalKilos: { $sum: "$kilos" },
        totalBags: { $sum: "$bags" },
      },
    },
    { $sort: { "_id.date": -1, "_id.slicedProductName": 1 } },
  ]);
  return rows.map((row) => ({
    date: row._id.date,
    slicedProductId: row._id.slicedProduct
      ? String(row._id.slicedProduct)
      : null,
    slicedProductName: row._id.slicedProductName,
    totalQuantityToSlice: row.totalQuantityToSlice,
    totalActualSlicedPcs: row.totalActualSlicedPcs,
    totalActualPacks: row.totalActualPacks,
    totalVariance: row.totalVariance,
    totalKilos: row.totalKilos,
    totalBags: row.totalBags,
  }));
}

async function resolveProduct(input: {
  id?: string;
  name: string;
}): Promise<{ id: Types.ObjectId | null; name: string }> {
  if (input.id && Types.ObjectId.isValid(input.id)) {
    const doc = await Product.findById(input.id).lean();
    if (doc) {
      return {
        id: new Types.ObjectId(input.id),
        name: doc.name,
      };
    }
  }
  const name = input.name.trim();
  if (!name) throw new Error("Product is required");
  return { id: null, name };
}

export async function getSliceRecord(
  id: string,
): Promise<SerializedSliceRecord | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await SliceRecord.findById(id).lean();
  return doc ? serializeSliceRecord(doc as never) : null;
}

async function generateProductionNumber(): Promise<string> {
  const date = new Date();
  const yyyymmdd = `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}`;
  const count = await SliceRecord.countDocuments({
    productionNumber: { $regex: `^PROD-${yyyymmdd}-` },
  });
  return `PROD-${yyyymmdd}-${String(count + 1).padStart(4, "0")}`;
}

export async function createSliceRecord(
  input: SliceRecordFormInput,
): Promise<SliceRecordMutationResult> {
  try {
    const user = await requireUser(["admin", "manager"]);
    const data = sliceSchema.parse(input);
    await dbConnect();
    const slicingDate = new Date(data.slicingDate);
    if (Number.isNaN(slicingDate.getTime())) {
      return { ok: false, error: "Invalid slicing date" };
    }

    let result: SerializedSliceRecord | null = null;
    let errorMessage: string | null = null;

    await withOptionalTransaction(async (session) => {
      const rawProduct =
        data.mainProductId && Types.ObjectId.isValid(data.mainProductId)
          ? await Product.findById(data.mainProductId).session(session)
          : null;
      const mainName = rawProduct?.name ?? data.mainProductName.trim();
      const mainId = rawProduct?._id ?? null;

      const rawQuantityUsed = Math.max(0, Number(data.quantityToSlice) || 0);
      if (rawProduct && rawQuantityUsed > rawProduct.stock) {
        errorMessage = `Insufficient raw stock for ${rawProduct.name} (have ${rawProduct.stock}, need ${rawQuantityUsed})`;
        return;
      }

      const rawUnitCost = rawProduct?.cost ?? 0;
      const rawTotalCost = mul(rawUnitCost, rawQuantityUsed);
      const totalProductionCost = add(
        rawTotalCost,
        data.marinadeCost,
        data.packagingCost,
        data.laborCost,
        data.otherCost,
      );

      const productionNumber =
        data.productionNumber.trim() || (await generateProductionNumber());

      const explicitOutputs = (data.outputs ?? []).filter(
        (o) => o.productName && Number(o.quantityProduced) > 0,
      );
      const outputs = explicitOutputs.length
        ? explicitOutputs
        : [
            {
              productId: data.slicedProductId,
              productName: data.slicedProductName,
              quantityProduced: data.actualPacks || data.actualSlicedPcs,
              unit: "pack" as const,
            },
          ];

      const totalOutputQuantity = outputs.reduce(
        (sum, o) => sum + Math.max(0, Number(o.quantityProduced) || 0),
        0,
      );
      const costPerUnit =
        totalOutputQuantity > 0
          ? Math.round(totalProductionCost / totalOutputQuantity)
          : totalProductionCost;

      const resolvedOutputs: {
        productId: Types.ObjectId | null;
        productName: string;
        quantityProduced: number;
        unit: (typeof PRODUCT_UNITS)[number];
        costPerUnit: number;
      }[] = [];

      for (const output of outputs) {
        const quantityProduced = Math.max(
          0,
          Number(output.quantityProduced) || 0,
        );
        const finishedProduct =
          output.productId && Types.ObjectId.isValid(output.productId)
            ? await Product.findById(output.productId).session(session)
            : null;
        const finishedName =
          finishedProduct?.name ?? output.productName.trim();
        const unit = (output.unit ?? "piece") as (typeof PRODUCT_UNITS)[number];

        if (finishedProduct && quantityProduced > 0) {
          const previousStock = finishedProduct.stock;
          finishedProduct.stock = previousStock + quantityProduced;
          finishedProduct.cost = costPerUnit;
          if (
            finishedProduct.stock > 0 &&
            !finishedProduct.available
          ) {
            finishedProduct.available = true;
          }
          await finishedProduct.save(sessionOptions(session));
          await InventoryLog.create(
            [
              {
                productId: finishedProduct._id,
                productName: finishedProduct.name,
                action: "production-in",
                quantity: quantityProduced,
                previousStock,
                newStock: finishedProduct.stock,
                reason: `Produced from batch ${productionNumber}`,
                userId: user.id || null,
                userName: user.name,
                branchId: finishedProduct.branchId,
              },
            ],
            sessionOptions(session),
          );
        }

        resolvedOutputs.push({
          productId: finishedProduct
            ? (finishedProduct._id as unknown as Types.ObjectId)
            : null,
          productName: finishedName,
          quantityProduced,
          unit,
          costPerUnit,
        });
      }

      if (rawProduct && rawQuantityUsed > 0) {
        const previousStock = rawProduct.stock;
        rawProduct.stock = Math.max(0, previousStock - rawQuantityUsed);
        await rawProduct.save(sessionOptions(session));
        await InventoryLog.create(
          [
            {
              productId: rawProduct._id,
              productName: rawProduct.name,
              action: "production-out",
              quantity: -rawQuantityUsed,
              previousStock,
              newStock: rawProduct.stock,
              reason: `Used in production batch ${productionNumber}`,
              userId: user.id || null,
              userName: user.name,
              branchId: rawProduct.branchId,
            },
          ],
          sessionOptions(session),
        );
      }

      const primaryOutput = resolvedOutputs[0];
      const slicedName =
        primaryOutput?.productName ?? data.slicedProductName.trim();
      const slicedId = primaryOutput?.productId ?? null;

      const [doc] = await SliceRecord.create(
        [
          {
            productionNumber,
            mainProduct: mainId,
            mainProductName: mainName,
            slicedProduct: slicedId,
            slicedProductName: slicedName,
            quantityToSlice: data.quantityToSlice,
            actualSlicedPcs: data.actualSlicedPcs,
            standardPacking: data.standardPacking,
            actualPacks: data.actualPacks,
            variance: data.variance,
            kilos: data.kilos,
            bags: data.bags,
            butal: data.butal,
            rawUnitCost,
            rawTotalCost,
            marinadeCost: data.marinadeCost,
            packagingCost: data.packagingCost,
            laborCost: data.laborCost,
            otherCost: data.otherCost,
            totalProductionCost,
            costPerUnit,
            outputs: resolvedOutputs,
            slicingDate,
          },
        ],
        sessionOptions(session),
      );
      if (!doc) throw new Error("Slicing record was not created");
      result = serializeSliceRecord(doc.toObject() as never);
    });

    if (errorMessage || !result) {
      return { ok: false, error: errorMessage ?? "Failed to create slicing record" };
    }

    revalidatePath("/slicing/history");
    revalidatePath("/slicing/daily-summary");
    revalidatePath("/inventory");
    revalidatePath("/products");
    return { ok: true, record: result };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create slicing record") };
  }
}

export async function updateSliceRecord(
  id: string,
  input: SliceRecordFormInput,
): Promise<SliceRecordMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = sliceSchema.parse(input);
    await dbConnect();
    const existing = await SliceRecord.findById(id);
    if (!existing) return { ok: false, error: "Slicing record not found" };
    const main = await resolveProduct({
      id: data.mainProductId,
      name: data.mainProductName,
    });
    const sliced = await resolveProduct({
      id: data.slicedProductId,
      name: data.slicedProductName,
    });
    const slicingDate = new Date(data.slicingDate);
    if (Number.isNaN(slicingDate.getTime())) {
      return { ok: false, error: "Invalid slicing date" };
    }
    existing.mainProduct = main.id;
    existing.mainProductName = main.name;
    existing.slicedProduct = sliced.id;
    existing.slicedProductName = sliced.name;
    existing.quantityToSlice = data.quantityToSlice;
    existing.actualSlicedPcs = data.actualSlicedPcs;
    existing.standardPacking = data.standardPacking;
    existing.actualPacks = data.actualPacks;
    existing.variance = data.variance;
    existing.kilos = data.kilos;
    existing.bags = data.bags;
    existing.butal = data.butal;
    if (data.productionNumber.trim()) {
      existing.productionNumber = data.productionNumber.trim();
    }
    existing.marinadeCost = data.marinadeCost;
    existing.packagingCost = data.packagingCost;
    existing.laborCost = data.laborCost;
    existing.otherCost = data.otherCost;
    existing.totalProductionCost = add(
      existing.rawTotalCost ?? 0,
      data.marinadeCost,
      data.packagingCost,
      data.laborCost,
      data.otherCost,
    );
    const totalOutputQuantity = (existing.outputs ?? []).reduce(
      (sum, o) => sum + (o.quantityProduced ?? 0),
      0,
    );
    if (totalOutputQuantity > 0) {
      existing.costPerUnit = Math.round(
        existing.totalProductionCost / totalOutputQuantity,
      );
    }
    existing.slicingDate = slicingDate;
    await existing.save();
    revalidatePath("/slicing/history");
    revalidatePath("/slicing/daily-summary");
    return { ok: true, record: serializeSliceRecord(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update slicing record") };
  }
}

export async function deleteSliceRecord(
  id: string,
): Promise<SliceRecordDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    await SliceRecord.findByIdAndDelete(id);
    revalidatePath("/slicing/history");
    revalidatePath("/slicing/daily-summary");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete slicing record") };
  }
}

// ----------------- Standard Packs -----------------

const packSchema = z.object({
  wholeChickenId: z.string().optional().default(""),
  wholeChickenName: z.string().min(1, "Whole chicken is required"),
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Product is required"),
  standardPacking: z.coerce.number().min(0).default(0),
  standardSlice: z.coerce.number().min(0).default(0),
  chickenSizeType: z.string().min(1).default("-"),
});

export type StandardPackFormInput = z.infer<typeof packSchema>;

export type StandardPackFilter = {
  chickenSizeType?: string;
};

export type StandardPackListResult = {
  items: SerializedStandardPack[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

function buildPackFilter(
  filter: StandardPackFilter,
): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  if (filter.chickenSizeType) {
    where.chickenSizeType = filter.chickenSizeType;
  }
  return where;
}

export async function listStandardPacksPaged({
  chickenSizeType = "",
  page = 1,
  limit = 50,
}: StandardPackFilter & {
  page?: number;
  limit?: number;
}): Promise<StandardPackListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildPackFilter({ chickenSizeType });
  const total = await StandardPack.countDocuments(where);
  const docs = await StandardPack.find(where)
    .sort({ wholeChickenName: 1, productName: 1, createdAt: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeStandardPack(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function listStandardPackSizeTypes(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const sizes = await StandardPack.distinct("chickenSizeType");
  return sizes
    .map((value) => String(value))
    .filter((value) => value.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function getStandardPack(
  id: string,
): Promise<SerializedStandardPack | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await StandardPack.findById(id).lean();
  return doc ? serializeStandardPack(doc as never) : null;
}

export async function createStandardPack(
  input: StandardPackFormInput,
): Promise<StandardPackMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = packSchema.parse(input);
    await dbConnect();
    const whole = await resolveProduct({
      id: data.wholeChickenId,
      name: data.wholeChickenName,
    });
    const product = await resolveProduct({
      id: data.productId,
      name: data.productName,
    });
    const doc = await StandardPack.create({
      wholeChicken: whole.id,
      wholeChickenName: whole.name,
      product: product.id,
      productName: product.name,
      standardPacking: data.standardPacking,
      standardSlice: data.standardSlice,
      chickenSizeType: data.chickenSizeType.trim() || "-",
    });
    revalidatePath("/slicing/standard-packs");
    return { ok: true, pack: serializeStandardPack(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create standard pack") };
  }
}

export async function updateStandardPack(
  id: string,
  input: StandardPackFormInput,
): Promise<StandardPackMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = packSchema.parse(input);
    await dbConnect();
    const existing = await StandardPack.findById(id);
    if (!existing) return { ok: false, error: "Standard pack not found" };
    const whole = await resolveProduct({
      id: data.wholeChickenId,
      name: data.wholeChickenName,
    });
    const product = await resolveProduct({
      id: data.productId,
      name: data.productName,
    });
    existing.wholeChicken = whole.id;
    existing.wholeChickenName = whole.name;
    existing.product = product.id;
    existing.productName = product.name;
    existing.standardPacking = data.standardPacking;
    existing.standardSlice = data.standardSlice;
    existing.chickenSizeType = data.chickenSizeType.trim() || "-";
    await existing.save();
    revalidatePath("/slicing/standard-packs");
    return { ok: true, pack: serializeStandardPack(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update standard pack") };
  }
}

export async function deleteStandardPack(
  id: string,
): Promise<StandardPackDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    await StandardPack.findByIdAndDelete(id);
    revalidatePath("/slicing/standard-packs");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete standard pack") };
  }
}
