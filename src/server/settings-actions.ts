"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { DEFAULT_BRANCH_ID, getActiveBranchId } from "@/lib/branch";
import { dbConnect } from "@/lib/mongodb";
import { serializeSettings } from "@/lib/serializers";
import {
  type ActionResult,
  actionError,
  actionErrorFrom,
  actionOk,
} from "@/server/action-result";
import Settings from "@/models/Settings";
import type { SerializedSettings } from "@/types";

const schema = z.object({
  businessName: z.string().min(1),
  address: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  currencySymbol: z.string().min(1).default("₱"),
  taxPercent: z.coerce.number().min(0).max(100),
  lowStockDefault: z.coerce.number().min(0),
  receiptFooter: z.string().optional().default(""),
  paymentMethods: z
    .object({
      cash: z.boolean(),
      gcash: z.boolean(),
      card: z.boolean(),
      split: z.boolean(),
    })
    .default({ cash: true, gcash: true, card: true, split: true }),
});

export type SettingsInput = z.infer<typeof schema>;

export type UpdateSettingsResult = ActionResult<SerializedSettings>;

export async function updateSettings(
  input: SettingsInput,
): Promise<UpdateSettingsResult> {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "admin") return actionError("Forbidden");
    const data = schema.parse(input);
    await dbConnect();
    await Settings.updateMany(
      { branchId: { $exists: false } },
      { $set: { branchId: DEFAULT_BRANCH_ID } },
    );
    const branchId = await getActiveBranchId();
    let doc = await Settings.findOne({ branchId });
    if (!doc) doc = await Settings.create({ branchId });
    const before = {
      businessName: doc.businessName,
      address: doc.address,
      phone: doc.phone,
      currencySymbol: doc.currencySymbol,
      taxPercent: doc.taxPercent,
      lowStockDefault: doc.lowStockDefault,
      receiptFooter: doc.receiptFooter,
      paymentMethods: doc.paymentMethods,
    };
    doc.businessName = data.businessName;
    doc.address = data.address;
    doc.phone = data.phone;
    doc.currencySymbol = data.currencySymbol;
    doc.taxPercent = data.taxPercent;
    doc.lowStockDefault = data.lowStockDefault;
    doc.receiptFooter = data.receiptFooter;
    doc.paymentMethods = data.paymentMethods;
    await doc.save();
    await logAudit({
      action: "settings.update",
      actor: user,
      entity: "settings",
      entityId: String(doc._id),
      before,
      after: data,
    });
    revalidatePath("/settings");
    return actionOk(serializeSettings(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to update settings");
  }
}
