import { Schema, model, models, type Model } from "mongoose";

export interface PurchaseItemDoc {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PurchaseBatchDoc {
  _id: string;
  date: Date;
  items: PurchaseItemDoc[];
  totalItems: number;
  totalAmount: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PurchaseItemSchema = new Schema<PurchaseItemDoc>(
  {
    name: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const PurchaseBatchSchema = new Schema<PurchaseBatchDoc>(
  {
    date: { type: Date, required: true, index: true },
    items: { type: [PurchaseItemSchema], default: [] },
    totalItems: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    notes: { type: String, default: "" },
  },
  { timestamps: true },
);

const PurchaseBatch: Model<PurchaseBatchDoc> =
  (models.PurchaseBatch as Model<PurchaseBatchDoc>) ||
  model<PurchaseBatchDoc>("PurchaseBatch", PurchaseBatchSchema);

export default PurchaseBatch;
