"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeSettings } from "@/lib/serializers";
import Settings from "@/models/Settings";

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

export async function updateSettings(input: SettingsInput) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") throw new Error("Forbidden");
  const data = schema.parse(input);
  await dbConnect();
  let doc = await Settings.findOne();
  if (!doc) doc = await Settings.create({});
  doc.businessName = data.businessName;
  doc.address = data.address;
  doc.phone = data.phone;
  doc.currencySymbol = data.currencySymbol;
  doc.taxPercent = data.taxPercent;
  doc.lowStockDefault = data.lowStockDefault;
  doc.receiptFooter = data.receiptFooter;
  doc.paymentMethods = data.paymentMethods;
  await doc.save();
  revalidatePath("/settings");
  return serializeSettings(doc.toObject() as never);
}
