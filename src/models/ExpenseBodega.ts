import { Schema, Types, model, models, type Model } from "mongoose";

export interface ExpenseBodegaDoc {
  _id: string;
  name: string;
  expenseDate: Date;
  amount: number;
  remarks: string;
  cashierId: Types.ObjectId | null;
  cashierName: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseBodegaSchema = new Schema<ExpenseBodegaDoc>(
  {
    name: { type: String, required: true, index: true },
    expenseDate: { type: Date, required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    remarks: { type: String, default: "" },
    cashierId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    cashierName: { type: String, default: "" },
  },
  { timestamps: true },
);

const ExpenseBodega: Model<ExpenseBodegaDoc> =
  (models.ExpenseBodega as Model<ExpenseBodegaDoc>) ||
  model<ExpenseBodegaDoc>("ExpenseBodega", ExpenseBodegaSchema);

export default ExpenseBodega;
