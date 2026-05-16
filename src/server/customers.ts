"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeCustomer } from "@/lib/serializers";
import CustomerPayment from "@/models/CustomerPayment";
import Customer, { CUSTOMER_TYPES } from "@/models/Customer";
import Order from "@/models/Order";
import Sale from "@/models/Sale";
import type { SerializedCustomer } from "@/types";

const schema = z.object({
  name: z.string().min(1),
  email: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  address: z.string().optional().default(""),
  type: z.enum(CUSTOMER_TYPES as [string, ...string[]]).default("Sale"),
  notes: z.string().optional().default(""),
});

export type CustomerFormInput = z.infer<typeof schema>;

export type CustomerListResult = {
  items: SerializedCustomer[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export async function listCustomers(
  query: string = "",
): Promise<SerializedCustomer[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = query
    ? {
        $or: [
          { name: { $regex: escapedQuery, $options: "i" } },
          { phone: { $regex: escapedQuery, $options: "i" } },
        ],
      }
    : {};
  const docs = await Customer.find(filter).sort({ name: 1 }).lean();
  return docs.map((d) => serializeCustomer(d as never));
}

export async function listCustomersPaged({
  name = "",
  page = 1,
  limit = 100,
}: {
  name?: string;
  page?: number;
  limit?: number;
}): Promise<CustomerListResult> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(limit) || 100));
  const safePage = Math.max(1, Math.floor(page) || 1);
  const filter = name ? { name } : {};
  const total = await Customer.countDocuments(filter);
  const docs = await Customer.find(filter)
    .sort({ name: 1 })
    .skip((safePage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();
  return {
    items: docs.map((d) => serializeCustomer(d as never)),
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function listCustomerNames(): Promise<string[]> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const docs = await Customer.find({}, { name: 1 }).sort({ name: 1 }).lean();
  return docs.map((d) => String((d as { name: string }).name));
}

export async function getCustomer(
  id: string,
): Promise<SerializedCustomer | null> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const doc = await Customer.findById(id).lean();
  return doc ? serializeCustomer(doc as never) : null;
}

export async function createCustomer(input: CustomerFormInput) {
  await requireUser(["admin", "manager", "cashier"]);
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Customer.create(data);
  revalidatePath("/customers");
  return serializeCustomer(doc.toObject() as never);
}

export async function updateCustomer(id: string, input: CustomerFormInput) {
  await requireUser(["admin", "manager", "cashier"]);
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Customer.findByIdAndUpdate(id, data, { new: true });
  if (!doc) throw new Error("Customer not found");
  revalidatePath("/customers");
  return serializeCustomer(doc.toObject() as never);
}

export async function deleteCustomer(id: string): Promise<void> {
  await requireUser(["admin", "manager", "cashier"]);
  await dbConnect();
  const [orders, sales, payments] = await Promise.all([
    Order.countDocuments({ customerId: id }),
    Sale.countDocuments({ customerId: id }),
    CustomerPayment.countDocuments({ customerId: id }),
  ]);
  if (orders + sales + payments > 0) {
    throw new Error("Customer is used by historical records and cannot be deleted");
  }
  await Customer.findByIdAndDelete(id);
  revalidatePath("/customers");
}
