import { Schema, model, models, type Model } from "mongoose";

export interface SupplierDoc {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  createdAt: Date;
  updatedAt: Date;
}

const SupplierSchema = new Schema<SupplierDoc>(
  {
    name: { type: String, required: true, trim: true, index: true },
    email: { type: String, default: "" },
    phone: { type: String, default: "" },
    address: { type: String, default: "" },
  },
  { timestamps: true },
);

const Supplier: Model<SupplierDoc> =
  (models.Supplier as Model<SupplierDoc>) ||
  model<SupplierDoc>("Supplier", SupplierSchema);

export default Supplier;
