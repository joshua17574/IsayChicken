import { Schema, model, models, type Model, type Types } from "mongoose";
import { moneyField } from "@/lib/money";

export interface DeliveryDoc {
  _id: string;
  supplier: Types.ObjectId | string | null;
  supplierName: string;
  deliveryCode: string;
  receiptNumber: string;
  totalBags: number;
  totalKilos: number;
  totalPieces: number;
  totalAmount: number;
  deliveryDate: Date;
  remarks: string;
  createdAt: Date;
  updatedAt: Date;
}

const DeliverySchema = new Schema<DeliveryDoc>(
  {
    supplier: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      default: null,
    },
    supplierName: { type: String, required: true, trim: true, index: true },
    deliveryCode: { type: String, default: "", trim: true, index: true },
    receiptNumber: { type: String, default: "", trim: true, index: true },
    totalBags: { type: Number, required: true, min: 0, default: 0 },
    totalKilos: { type: Number, required: true, min: 0, default: 0 },
    totalPieces: { type: Number, required: true, min: 0, default: 0 },
    totalAmount: moneyField({ required: true, default: 0 }),
    deliveryDate: { type: Date, required: true, index: true },
    remarks: { type: String, default: "" },
  },
  { timestamps: true },
);

const Delivery: Model<DeliveryDoc> =
  (models.Delivery as Model<DeliveryDoc>) ||
  model<DeliveryDoc>("Delivery", DeliverySchema);

export default Delivery;
