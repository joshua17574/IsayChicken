import { Schema, Types, model, models, type Model } from "mongoose";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/constants";
import { moneyField } from "@/lib/money";

export interface ExpenseBodegaDoc {
  _id: string;
  name: string;
  category: ExpenseCategory;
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
    category: {
      type: String,
      enum: EXPENSE_CATEGORIES,
      default: "Other",
      required: true,
      index: true,
    },
    expenseDate: { type: Date, required: true, index: true },
    amount: moneyField({ required: true }),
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
