import { Schema, Types, model, models, type Model } from "mongoose";
import { moneyField } from "@/lib/money";

export interface CustomerPaymentDoc {
  _id: string;
  customerId: Types.ObjectId | null;
  customerName: string;
  paymentDate: Date;
  amount: number;
  referenceNo: string;
  receiptImageUrl: string;
  remarks: string;
  cashierId: Types.ObjectId | null;
  cashierName: string;
  branchId: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerPaymentSchema = new Schema<CustomerPaymentDoc>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
      index: true,
    },
    customerName: { type: String, default: "", index: true },
    paymentDate: { type: Date, required: true, index: true },
    amount: moneyField({ required: true }),
    referenceNo: { type: String, default: "" },
    receiptImageUrl: { type: String, default: "" },
    remarks: { type: String, default: "" },
    cashierId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cashierName: { type: String, default: "" },
    branchId: { type: String, default: "main", index: true },
  },
  { timestamps: true },
);

CustomerPaymentSchema.index({ customerId: 1, paymentDate: -1 });
CustomerPaymentSchema.index({ cashierId: 1, paymentDate: -1 });

const CustomerPayment: Model<CustomerPaymentDoc> =
  (models.CustomerPayment as Model<CustomerPaymentDoc>) ||
  model<CustomerPaymentDoc>("CustomerPayment", CustomerPaymentSchema);

export default CustomerPayment;
