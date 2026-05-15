import { Schema, model, models, type Model } from "mongoose";

export interface CustomerDoc {
  _id: string;
  name: string;
  phone?: string;
  address?: string;
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<CustomerDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, default: "", index: true },
    address: { type: String, default: "" },
    notes: { type: String, default: "" },
    totalOrders: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// Indexes for customer search and aggregates.
CustomerSchema.index({ name: "text", phone: "text" }, { weights: { name: 5, phone: 3 } });
CustomerSchema.index({ totalSpent: -1 });

const Customer: Model<CustomerDoc> =
  (models.Customer as Model<CustomerDoc>) ||
  model<CustomerDoc>("Customer", CustomerSchema);

export default Customer;
