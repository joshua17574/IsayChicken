import { Schema, model, models, type Model } from "mongoose";

export interface SettingsDoc {
  _id: string;
  branchId: string;
  businessName: string;
  address: string;
  phone: string;
  currencySymbol: string;
  taxPercent: number;
  lowStockDefault: number;
  receiptFooter: string;
  paymentMethods: {
    cash: boolean;
    gcash: boolean;
    card: boolean;
    split: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<SettingsDoc>(
  {
    branchId: { type: String, required: true, default: "main", index: true },
    businessName: { type: String, default: "" },
    address: { type: String, default: "" },
    phone: { type: String, default: "" },
    currencySymbol: { type: String, default: "₱" },
    taxPercent: { type: Number, default: 12 },
    lowStockDefault: { type: Number, default: 10 },
    receiptFooter: { type: String, default: "" },
    paymentMethods: {
      cash: { type: Boolean, default: true },
      gcash: { type: Boolean, default: true },
      card: { type: Boolean, default: true },
      split: { type: Boolean, default: true },
    },
  },
  { timestamps: true },
);

SettingsSchema.index({ branchId: 1 }, { unique: true });

const Settings: Model<SettingsDoc> =
  (models.Settings as Model<SettingsDoc>) ||
  model<SettingsDoc>("Settings", SettingsSchema);

export default Settings;
