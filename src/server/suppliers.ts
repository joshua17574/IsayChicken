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

export type SupplierMutationResult =
  | { ok: true; supplier: SerializedSupplier }
  | { ok: false; error: string };

export type SupplierDeleteResult =
  | { ok: true }
  | { ok: false; error: string };

function mutationErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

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

export async function createSupplier(
  input: SupplierFormInput,
): Promise<SupplierMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const doc = await Supplier.create(data);
    revalidatePath("/suppliers");
    return { ok: true, supplier: serializeSupplier(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to create supplier") };
  }
}

export async function updateSupplier(
  id: string,
  input: SupplierFormInput,
): Promise<SupplierMutationResult> {
  try {
    await requireUser(["admin", "manager"]);
    const data = schema.parse(input);
    await dbConnect();
    const doc = await Supplier.findByIdAndUpdate(id, data, { new: true });
    if (!doc) return { ok: false, error: "Supplier not found" };
    revalidatePath("/suppliers");
    return { ok: true, supplier: serializeSupplier(doc.toObject() as never) };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to update supplier") };
  }
}

export async function deleteSupplier(
  id: string,
): Promise<SupplierDeleteResult> {
  try {
    await requireUser(["admin", "manager"]);
    await dbConnect();
    const deleted = await Supplier.findByIdAndDelete(id);
    if (!deleted) {
      return { ok: true };
    }
    // Cascade-clear supplier reference on historical deliveries so the
    // supplier is truly removed from MongoDB. Denormalized supplierName is
    // preserved on Delivery documents for audit/reporting.
    await Delivery.updateMany(
      { supplier: deleted._id },
      { $set: { supplier: null } },
    );
    revalidatePath("/suppliers");
    revalidatePath("/deliveries");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: mutationErrorMessage(err, "Failed to delete supplier") };
  }
}
