import { Schema, Types, model, models, type Model } from "mongoose";
import { moneyField } from "@/lib/money";

export const SALE_SOURCES = ["whole", "bodega", "grocery"] as const;
export type SaleSource = (typeof SALE_SOURCES)[number];

export interface SaleItemDoc {
  productId: Types.ObjectId | null;
  productName: string;
  category: string;
  quantity: number;
  price: number;
  cost: number;
  lineTotal: number;
  lineCost: number;
  remarks?: string;
}

export interface SaleDoc {
  _id: string;
  receiptNumber: string;
  saleDate: Date;
  customerId: Types.ObjectId | null;
  customerName: string;
  source: SaleSource;
  items: SaleItemDoc[];
  subtotal: number;
  discount: number;
  total: number;
  cashierId: Types.ObjectId | null;
  cashierName: string;
  notes?: string;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const SaleItemSchema = new Schema<SaleItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", default: null },
    productName: { type: String, required: true, trim: true },
    category: { type: String, default: "" },
    quantity: { type: Number, required: true, min: 0 },
    price: moneyField({ required: true }),
    cost: moneyField({ required: true, default: 0 }),
    lineTotal: moneyField({ required: true }),
    lineCost: moneyField({ required: true, default: 0 }),
    remarks: { type: String, default: "" },
  },
  { _id: false },
);

const SaleSchema = new Schema<SaleDoc>(
  {
    receiptNumber: { type: String, required: true, unique: true, index: true },
    saleDate: { type: Date, required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", default: null },
    customerName: { type: String, default: "", index: true },
    source: {
      type: String,
      enum: SALE_SOURCES,
      default: "whole",
      required: true,
      index: true,
    },
    items: { type: [SaleItemSchema], default: [] },
    subtotal: moneyField({ required: true, default: 0 }),
    discount: moneyField({ required: true, default: 0 }),
    total: moneyField({ required: true, default: 0 }),
    cashierId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cashierName: { type: String, default: "" },
    notes: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

SaleSchema.index({ branchId: 1, saleDate: -1, createdAt: -1 });
SaleSchema.index({ branchId: 1, customerId: 1, saleDate: -1 });
SaleSchema.index({ branchId: 1, source: 1, saleDate: -1 });

const Sale: Model<SaleDoc> =
  (models.Sale as Model<SaleDoc>) || model<SaleDoc>("Sale", SaleSchema);

export default Sale;
