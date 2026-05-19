import { Types } from "mongoose";
import { z } from "zod";

import { moneySchema } from "@/lib/money";
import { SALE_SOURCES, type SaleSource } from "@/models/Sale";
import type {
  SerializedSale,
  SerializedSaleLine,
} from "@/types";

const moneyInputSchema = z.coerce.number().pipe(moneySchema);

export const saleItemSchema = z.object({
  productId: z.string().optional().default(""),
  productName: z.string().min(1, "Product is required"),
  category: z.string().optional().default(""),
  quantity: z.coerce.number().min(0).default(0),
  price: moneyInputSchema.default(0),
  lineTotal: moneyInputSchema.default(0),
  remarks: z.string().optional().default(""),
});

export const saleSchema = z.object({
  receiptNumber: z.string().optional().default(""),
  saleDate: z.string().min(1, "Sale date is required"),
  customerId: z.string().optional().default(""),
  customerName: z.string().min(1, "Customer is required"),
  source: z.enum(SALE_SOURCES).default("whole"),
  items: z.array(saleItemSchema).min(1, "At least one item is required"),
  discount: moneyInputSchema.default(0),
  notes: z.string().optional().default(""),
});

export type SaleFormInput = z.infer<typeof saleSchema>;

export type SaleFilter = {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  customerName?: string;
  receiptNumber?: string;
  source?: SaleSource | "";
  categories?: string[];
  products?: string[];
};

export type SaleListResult = {
  items: SerializedSale[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type SaleTotals = {
  count: number;
  totalQuantity: number;
  grandTotal: number;
};

export type SaleMutationResult =
  | { ok: true; sale: SerializedSale }
  | { ok: false; error: string };

export type SaleDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

export type { SerializedSale, SerializedSaleLine };

export function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function parseDateRange(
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

export function buildSaleFilter(filter: SaleFilter): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  const dateRange = parseDateRange(filter.startDate, filter.endDate);
  if (Object.keys(dateRange).length > 0) where.saleDate = dateRange;
  if (filter.customerId && Types.ObjectId.isValid(filter.customerId)) {
    where.customerId = new Types.ObjectId(filter.customerId);
  } else if (filter.customerName) {
    const escaped = filter.customerName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    where.customerName = { $regex: escaped, $options: "i" };
  }
  if (filter.receiptNumber) {
    const escaped = filter.receiptNumber.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );
    where.receiptNumber = { $regex: escaped, $options: "i" };
  }
  if (filter.source) where.source = filter.source;
  return where;
}

export function buildSaleLineFilter(filter: SaleFilter): {
  $match: Record<string, unknown>;
  $itemMatch: Record<string, unknown> | null;
} {
  const top = buildSaleFilter(filter);
  const itemMatch: Record<string, unknown> = {};
  if (filter.categories && filter.categories.length > 0) {
    itemMatch["items.category"] = { $in: filter.categories };
  }
  if (filter.products && filter.products.length > 0) {
    itemMatch["items.productName"] = { $in: filter.products };
  }
  return {
    $match: top,
    $itemMatch: Object.keys(itemMatch).length > 0 ? itemMatch : null,
  };
}
