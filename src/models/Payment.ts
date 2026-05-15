import { Schema, Types, model, models, type Model } from "mongoose";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";

export interface PaymentDoc {
  _id: string;
  orderId: Types.ObjectId;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<PaymentDoc>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    amount: { type: Number, required: true, min: 0 },
    reference: { type: String, default: "" },
  },
  { timestamps: true },
);

// Indexes for payment lookup by order and date range reporting.
PaymentSchema.index({ orderId: 1 });
PaymentSchema.index({ method: 1, createdAt: -1 });

const Payment: Model<PaymentDoc> =
  (models.Payment as Model<PaymentDoc>) ||
  model<PaymentDoc>("Payment", PaymentSchema);

export default Payment;
