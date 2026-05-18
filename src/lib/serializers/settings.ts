import type { SettingsDoc } from "@/models/Settings";
import type { SerializedSettings } from "@/types";

export function serializeSettings(doc: SettingsDoc): SerializedSettings {
  return {
    businessName: doc.businessName,
    address: doc.address,
    phone: doc.phone,
    currencySymbol: doc.currencySymbol,
    taxPercent: doc.taxPercent,
    lowStockDefault: doc.lowStockDefault,
    receiptFooter: doc.receiptFooter,
    paymentMethods: doc.paymentMethods,
  };
}
