"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { serializeCategory } from "@/lib/serializers";
import Category from "@/models/Category";
import type { SerializedCategory } from "@/types";

const schema = z.object({
  name: z.string().min(1),
  description: z.string().optional().default(""),
  active: z.boolean().optional().default(true),
});

export async function listCategories(): Promise<SerializedCategory[]> {
  await requireUser(["admin", "manager"]);
  await dbConnect();
  const docs = await Category.find().sort({ name: 1 }).lean();
  return docs.map((d) => serializeCategory(d as never));
}

export async function createCategory(input: z.infer<typeof schema>) {
  await requireUser(["admin", "manager"]);
  const data = schema.parse(input);
  await dbConnect();
  const doc = await Category.create(data);
  revalidatePath("/products");
  return serializeCategory(doc.toObject() as never);
}
