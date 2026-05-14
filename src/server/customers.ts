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

export async function listCustomers(
  query: string = "",
): Promise<SerializedCustomer[]> {
  await dbConnect();
  const filter = query
    ? {
        $or: [
          { name: { $regex: query, $options: "i" } },
          { phone: { $regex: query, $options: "i" } },
        ],
      }
    : {};
  const docs = await Customer.find(filter).sort({ name: 1 }).lean();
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
