import { Schema, model, models, type Model } from "mongoose";
import { BUSINESS } from "@/lib/constants";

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
    businessName: { type: String, default: BUSINESS.name },
    address: { type: String, default: BUSINESS.address },
    phone: { type: String, default: BUSINESS.phone },
    currencySymbol: { type: String, default: BUSINESS.currencySymbol },
    taxPercent: { type: Number, default: BUSINESS.defaultTaxPercent },
    lowStockDefault: { type: Number, default: BUSINESS.defaultLowStock },
    receiptFooter: { type: String, default: BUSINESS.receiptFooter },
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
