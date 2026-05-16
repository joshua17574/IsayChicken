"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeSupplier } from "@/lib/serializers";
import Delivery from "@/models/Delivery";
import Supplier from "@/models/Supplier";
import type { SerializedSupplier } from "@/types";

const schema = z.object({
  name: z.string().min(1),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
});

export type SupplierFormInput = z.infer<typeof schema>;

export type SupplierListResult = {
  items: SerializedSupplier[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export async function listSuppliers(): Promise<SerializedSupplier[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const docs = await Supplier.find({}).sort({ name: 1 }).lean();
  return docs.map((d) => serializeSupplier(d as never));
}

export async function listSuppliersPaged({
  name = "",
  page = 1,
  limit = 10,
}: {
  name?: string;
  page?: number;
  limit?: number;
}): Promise<SupplierListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 10));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const filter = name ? { name } : {};
  const total = await Supplier.countDocuments(filter);
  const docs = await Supplier.find(filter)
    .sort({ name: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeSupplier(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function listSupplierNames(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const docs = await Supplier.find({}, { name: 1 }).sort({ name: 1 }).lean();
  return docs.map((d) => String((d as { name: string }).name));
}

export async function getSupplier(
  id: string,
): Promise<SerializedSupplier | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await Supplier.findById(id).lean();
  return doc ? serializeSupplier(doc as never) : null;
}

export async function createSupplier(input: SupplierFormInput) {
  await requireUser(["admin", "manager"]);
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Supplier.create(data);
  revalidatePath("/suppliers");
  return serializeSupplier(doc.toObject() as never);
}

export async function updateSupplier(id: string, input: SupplierFormInput) {
  await requireUser(["admin", "manager"]);
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Supplier.findByIdAndUpdate(id, data, { new: true });
  if (!doc) throw new Error("Supplier not found");
  revalidatePath("/suppliers");
  return serializeSupplier(doc.toObject() as never);
}

export async function deleteSupplier(id: string): Promise<void> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const deliveries = await Delivery.countDocuments({ supplier: id });
  if (deliveries > 0) {
    throw new Error("Supplier is used by historical records and cannot be deleted");
  }
  await Supplier.findByIdAndDelete(id);
  revalidatePath("/suppliers");
}
