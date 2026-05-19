import { Schema, Types, model, models, type Model } from "mongoose";
import { PAYMENT_METHODS, type PaymentMethod } from "@/lib/constants";
import { moneyField } from "@/lib/money";

export type PaymentProvider = "manual" | "paymongo";
export type PaymentProviderStatus = "pending" | "paid" | "failed" | "expired" | "refunded";

export interface PaymentDoc {
  _id: string;
  orderId: Types.ObjectId;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  provider: PaymentProvider;
  providerStatus: PaymentProviderStatus;
  providerPaymentId?: string;
  checkoutUrl?: string;
  branchId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<PaymentDoc>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    amount: moneyField({ required: true }),
    reference: { type: String, default: "" },
    provider: { type: String, enum: ["manual", "paymongo"], default: "manual", index: true },
    providerStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "expired", "refunded"],
      default: "paid",
      index: true,
    },
    providerPaymentId: { type: String, default: "" },
    checkoutUrl: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

// Enforce uniqueness of the upstream provider's payment/link identifier so
// that a duplicated webhook delivery cannot create a second Payment row
// for the same PayMongo link. Empty strings (legacy / manual payments) are
// excluded from the constraint via a partial filter.
PaymentSchema.index(
  { providerPaymentId: 1 },
  {
    name: "providerPaymentId_unique_nonempty",
    unique: true,
    partialFilterExpression: { providerPaymentId: { $type: "string", $gt: "" } },
  },
);

const Payment: Model<PaymentDoc> =
  (models.Payment as Model<PaymentDoc>) ||
  model<PaymentDoc>("Payment", PaymentSchema);

export default Payment;
