import { Schema, Types, model, models, type Model } from "mongoose";
import {
  PRODUCT_UNITS,
  PURCHASE_DESTINATIONS,
  PURCHASE_STATUSES,
  type ProductUnit,
  type PurchaseDestination,
  type PurchaseStatus,
} from "@/lib/constants";
import { moneyField } from "@/lib/money";

export interface PurchaseItemDoc {
  productId: Types.ObjectId | string | null;
  productCode: string;
  name: string;
  unit: ProductUnit;
  destination: PurchaseDestination;
  orderedQuantity: number;
  receivedQuantity: number;
  varianceQuantity: number;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  subtotal: number;
}

export interface PurchaseBatchDoc {
  _id: string;
  date: Date;
  supplierId: Types.ObjectId | string | null;
  supplierName: string;
  drNumber: string;
  deliveryCode: string;
  receiptNumber: string;
  status: PurchaseStatus;
  receivedDate?: Date | null;
  receivedBy?: Types.ObjectId | string | null;
  receivedByName: string;
  items: PurchaseItemDoc[];
  totalItems: number;
  totalBags: number;
  totalKilos: number;
  totalPieces: number;
  totalAmount: number;
  notes?: string;
  remarks: string;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseItemSchema = new Schema<PurchaseItemDoc>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      default: null,
    },
    productCode: { type: String, default: "", trim: true },
    name: { type: String, required: true, trim: true },
    unit: {
      type: String,
      enum: PRODUCT_UNITS,
      default: "piece",
      required: true,
    },
    destination: {
      type: String,
      enum: PURCHASE_DESTINATIONS,
      default: "bodega",
      required: true,
    },
    orderedQuantity: { type: Number, required: true, min: 0, default: 0 },
    receivedQuantity: { type: Number, required: true, min: 0, default: 0 },
    varianceQuantity: { type: Number, required: true, default: 0 },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    unitPrice: moneyField({ required: true, default: 0 }),
    unitCost: moneyField({ required: true, default: 0 }),
    subtotal: moneyField({ required: true, default: 0 }),
  },
  { _id: false },
);

const PurchaseBatchSchema = new Schema<PurchaseBatchDoc>(
  {
    date: { type: Date, required: true, index: true },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    supplierName: { type: String, default: "", trim: true, index: true },
    drNumber: { type: String, default: "", trim: true, index: true },
    deliveryCode: { type: String, default: "", trim: true, index: true },
    receiptNumber: { type: String, default: "", trim: true, index: true },
    status: {
      type: String,
      enum: PURCHASE_STATUSES,
      default: "pending_receiving",
      required: true,
      index: true,
    },
    receivedDate: { type: Date, default: null },
    receivedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    receivedByName: { type: String, default: "" },
    items: { type: [PurchaseItemSchema], default: [] },
    totalItems: { type: Number, required: true, min: 0, default: 0 },
    totalBags: { type: Number, required: true, min: 0, default: 0 },
    totalKilos: { type: Number, required: true, min: 0, default: 0 },
    totalPieces: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: moneyField({ required: true, default: 0 }),
    notes: { type: String, default: "" },
    remarks: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

const PurchaseBatch: Model<PurchaseBatchDoc> =
  (models.PurchaseBatch as Model<PurchaseBatchDoc>) ||
  model<PurchaseBatchDoc>("PurchaseBatch", PurchaseBatchSchema);

export default PurchaseBatch;
