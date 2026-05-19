"use server";

import { type PipelineStage } from "mongoose";

import { requireUser } from "@/lib/auth";
import { getActiveBranchId } from "@/lib/branch";
import { dbConnect } from "@/lib/mongodb";
import { serializeSale } from "@/lib/serializers";
import Sale, { type SaleSource } from "@/models/Sale";
import type { SerializedSale, SerializedSaleLine } from "@/types";

import {
  buildSaleFilter,
  buildSaleLineFilter,
  type SaleFilter,
  type SaleListResult,
  type SaleTotals,
} from "@/server/sales-shared";

export async function listSalesPaged({
  startDate = "",
  endDate = "",
  customerId = "",
  customerName = "",
  page = 1,
  limit = 50,
}: SaleFilter & {
  page?: number;
  limit?: number;
}): Promise<SaleListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 50));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const where = buildSaleFilter({
    startDate,
    endDate,
    customerId,
    customerName,
    branchId,
  });
  const total = await Sale.countDocuments(where);
  const docs = await Sale.find(where)
    .sort({ saleDate: -1, createdAt: -1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeSale(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function summarizeSales(filter: SaleFilter): Promise<{
  count: number;
  totalAmount: number;
}> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const where = buildSaleFilter({ ...filter, branchId });
  const result = await Sale.aggregate<{
    _id: null;
    count: number;
    totalAmount: number;
  }>([
    { $match: where },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        totalAmount: { $sum: "$total" },
      },
    },
  ]);
  const summary = result[0];
  return {
    count: summary?.count ?? 0,
    totalAmount: summary?.totalAmount ?? 0,
  };
}

export async function listSaleLines(
  filter: SaleFilter,
  options: { limit?: number } = {},
): Promise<SerializedSaleLine[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const { $match, $itemMatch } = buildSaleLineFilter({ ...filter, branchId });
  const limit = Math.max(1, Math.min(5000, Math.floor(options.limit ?? 500)));
  const pipeline: PipelineStage[] = [
    { $match },
    { $sort: { saleDate: -1, createdAt: -1 } },
    { $limit: limit },
    { $unwind: "$items" },
  ];
  if ($itemMatch) pipeline.push({ $match: $itemMatch });
  pipeline.push({
    $project: {
      _id: 0,
      saleId: { $toString: "$_id" },
      receiptNumber: 1,
      saleDate: 1,
      customerName: 1,
      source: 1,
      category: "$items.category",
      productName: "$items.productName",
      quantity: "$items.quantity",
      price: "$items.price",
      lineTotal: "$items.lineTotal",
      remarks: "$items.remarks",
    },
  });
  const rows = await Sale.aggregate<{
    saleId: string;
    receiptNumber: string;
    saleDate: Date;
    customerName: string;
    source: SaleSource;
    category: string;
    productName: string;
    quantity: number;
    price: number;
    lineTotal: number;
    remarks?: string;
  }>(pipeline);
  return rows.map((row) => ({
    saleId: row.saleId,
    receiptNumber: row.receiptNumber,
    saleDate: row.saleDate.toISOString(),
    customerName: row.customerName ?? "",
    source: row.source,
    category: row.category ?? "",
    productName: row.productName,
    quantity: row.quantity,
    price: row.price,
    lineTotal: row.lineTotal,
    remarks: row.remarks ?? "",
  }));
}

export async function summarizeSaleLines(
  filter: SaleFilter,
): Promise<SaleTotals> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const { $match, $itemMatch } = buildSaleLineFilter({ ...filter, branchId });
  const pipeline: PipelineStage[] = [
    { $match },
    { $unwind: "$items" },
  ];
  if ($itemMatch) pipeline.push({ $match: $itemMatch });
  pipeline.push({
    $group: {
      _id: null,
      count: { $sum: 1 },
      totalQuantity: { $sum: "$items.quantity" },
      grandTotal: { $sum: "$items.lineTotal" },
    },
  });
  const result = await Sale.aggregate<{
    _id: null;
    count: number;
    totalQuantity: number;
    grandTotal: number;
  }>(pipeline);
  const summary = result[0];
  return {
    count: summary?.count ?? 0,
    totalQuantity: summary?.totalQuantity ?? 0,
    grandTotal: summary?.grandTotal ?? 0,
  };
}

export async function listSaleLineCategories(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const values = await Sale.distinct("items.category", { branchId });
  return (values as string[])
    .filter((value) => value && value.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function listSaleLineProductNames(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const values = await Sale.distinct("items.productName", { branchId });
  return (values as string[])
    .filter((value) => value && value.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function getSale(id: string): Promise<SerializedSale | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const branchId = await getActiveBranchId();
  const doc = await Sale.findOne({ _id: id, branchId }).lean();
  return doc ? serializeSale(doc as never) : null;
}
