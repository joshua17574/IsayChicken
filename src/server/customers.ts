"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { dbConnect } from "@/lib/mongodb";
import { serializeCustomer } from "@/lib/serializers";
import Customer from "@/models/Customer";
import type { SerializedCustomer } from "@/types";

const schema = z.object({
  name: z.string().min(1),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

export type CustomerFormInput = z.infer<typeof schema>;

export type ListCustomersResult = {
  customers: SerializedCustomer[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function listCustomers(
  query: string = "",
  options: { page?: number; pageSize?: number; limit?: number } = {},
): Promise<ListCustomersResult> {
  await dbConnect();
  const filter: Record<string, unknown> = {};
  const q = query.trim();
  if (q) {
    const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: safe, $options: "i" } },
      { phone: { $regex: safe, $options: "i" } },
    ];
  }
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const pageSize = Math.min(
    500,
    Math.max(1, Math.floor(options.pageSize ?? options.limit ?? 50)),
  );
  const isEmptyFilter = Object.keys(filter).length === 0;
  const [docs, total] = await Promise.all([
    Customer.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    isEmptyFilter
      ? Customer.estimatedDocumentCount()
      : Customer.countDocuments(filter, { limit: 50001 }),
  ]);
  return {
    customers: docs.map((d) => serializeCustomer(d as never)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function searchCustomers(
  query: string,
  limit = 25,
): Promise<SerializedCustomer[]> {
  await dbConnect();
  const q = query.trim();
  if (!q) return [];
  const safe = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const docs = await Customer.find({
    $or: [
      { name: { $regex: safe, $options: "i" } },
      { phone: { $regex: safe, $options: "i" } },
    ],
  })
    .sort({ totalSpent: -1, name: 1 })
    .limit(Math.min(50, Math.max(1, limit)))
    .lean();
  return docs.map((d) => serializeCustomer(d as never));
}

export async function getCustomer(
  id: string,
): Promise<SerializedCustomer | null> {
  await dbConnect();
  const doc = await Customer.findById(id).lean();
  return doc ? serializeCustomer(doc as never) : null;
}

export async function createCustomer(input: CustomerFormInput) {
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Customer.create(data);
  revalidatePath("/customers");
  return serializeCustomer(doc.toObject() as never);
}

export async function updateCustomer(id: string, input: CustomerFormInput) {
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Customer.findByIdAndUpdate(id, data, { new: true });
  if (!doc) throw new Error("Customer not found");
  revalidatePath("/customers");
  return serializeCustomer(doc.toObject() as never);
}

export async function deleteCustomer(id: string): Promise<void> {
  await dbConnect();
  await Customer.findByIdAndDelete(id);
  revalidatePath("/customers");
}
