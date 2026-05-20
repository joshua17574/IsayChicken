"use server";

import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { PRODUCT_UNITS } from "@/lib/constants";
import { add, moneySchema, mul } from "@/lib/money";
import { dbConnect } from "@/lib/mongodb";
import {
  sessionOptions,
  withOptionalTransaction,
} from "@/lib/mongodb-transaction";
import { serializeSliceRecord } from "@/lib/serializers";
import InventoryLog from "@/models/InventoryLog";
import Product from "@/models/Product";
import SliceRecord from "@/models/SliceRecord";
import {
  mutationErrorMessage,
  resolveProduct,
} from "@/server/slicing/shared";
import type { SerializedSliceRecord } from "@/types";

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
  slicer: z.string().optional().default(""),
  packer: z.string().optional().default(""),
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
  const branchId = await getActiveBranchId();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = { branchId, ...buildSliceFilter({ startDate, endDate, slicedProductId }) };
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
  const branchId = await getActiveBranchId();
  const where = { branchId, ...buildSliceFilter(filter) };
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

export async function getSliceRecord(
  id: string,
): Promise<SerializedSliceRecord | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await SliceRecord.findOne({ _id: id, branchId }).lean();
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
            slicer: data.slicer.trim(),
            packer: data.packer.trim(),
            branchId: await getActiveBranchId(),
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
    return { ok: true, record: serializeSliceRecord(existing.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update slicing record") };
  }
}

/**
 * Bulk create variant used by the letson-style multi-row Add Slicing form.
 *
 * Internally delegates one row at a time to `createSliceRecord` so that we
 * keep its inventory-decrement / inventory-log / production-output behavior
 * for every row, and so the schema-level validation matches.
 *
 * The result reports per-row outcome so the UI can show "3 of 4 saved" if
 * something partially fails.
 */
export type BulkSliceCreateRowResult =
  | { ok: true; index: number; record: SerializedSliceRecord }
  | { ok: false; index: number; error: string };

export type BulkSliceCreateResult = {
  ok: boolean;
  savedCount: number;
  rowResults: BulkSliceCreateRowResult[];
  records: SerializedSliceRecord[];
};

export async function createSliceRecordsBulk(
  inputs: SliceRecordFormInput[],
): Promise<BulkSliceCreateResult> {
  const rowResults: BulkSliceCreateRowResult[] = [];
  const records: SerializedSliceRecord[] = [];
  for (let index = 0; index < inputs.length; index += 1) {
    const input = inputs[index]!;
    // We call the single-record creator so all schema rules + inventory
    // side effects stay in one place. Each call runs in its own transaction.
    const result = await createSliceRecord(input);
    if (result.ok) {
      rowResults.push({ ok: true, index, record: result.record });
      records.push(result.record);
    } else {
      rowResults.push({ ok: false, index, error: result.error });
    }
  }
  const savedCount = records.length;
  return {
    ok: savedCount === inputs.length,
    savedCount,
    rowResults,
    records,
  };
}

export async function deleteSliceRecord(
  id: string,
): Promise<SliceRecordDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const branchId = await getActiveBranchId();
    await SliceRecord.findOneAndDelete({ _id: id, branchId });
    revalidatePath("/slicing/history");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete slicing record") };
  }
}
