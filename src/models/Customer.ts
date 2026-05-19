import { Schema, model, models, type Model } from "mongoose";
import { moneyField } from "@/lib/money";

export type CustomerType = "Outlet" | "Sale" | "Credit";

export const CUSTOMER_TYPES: CustomerType[] = ["Outlet", "Sale", "Credit"];

export interface CustomerDoc {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  type: CustomerType;
  notes?: string;
  totalOrders: number;
  totalBodegaSales: number;
  totalSpent: number;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<CustomerDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    email: { type: String, default: "" },
    phone: { type: String, default: "", index: true },
    address: { type: String, default: "" },
    type: {
      type: String,
      enum: CUSTOMER_TYPES,
      default: "Sale",
      required: true,
    },
    notes: { type: String, default: "" },
    totalOrders: { type: Number, default: 0 },
    totalBodegaSales: { type: Number, default: 0 },
    totalSpent: moneyField({ default: 0 }),
  },
  { timestamps: true },
);

const Customer: Model<CustomerDoc> =
  (models.Customer as Model<CustomerDoc>) ||
  model<CustomerDoc>("Customer", CustomerSchema);

export default Customer;
