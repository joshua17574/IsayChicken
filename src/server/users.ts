"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { ROLES } from "@/lib/constants";
import { serializeUser } from "@/lib/serializers";
import User from "@/models/User";
import type { SerializedUser } from "@/types";

const createSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.enum(ROLES),
  active: z.boolean().optional().default(true),
});

const updateSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().optional().default(""),
  role: z.enum(ROLES),
  active: z
    .union([z.boolean(), z.string()])
    .transform((v) => v === true || v === "true" || v === "on"),
});

export type UserCreateInput = z.infer<typeof createSchema>;
export type UserUpdateInput = z.infer<typeof updateSchema>;

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    throw new Error("Forbidden");
  }
}

export async function listUsers(): Promise<SerializedUser[]> {
  await requireAdmin();
  await dbConnect();
  const docs = await User.find().sort({ createdAt: -1 }).lean();
  return docs.map((d) => serializeUser(d as never));
}

export async function createUser(input: UserCreateInput): Promise<SerializedUser> {
  await requireAdmin();
  const data = createSchema.parse(input);
  await dbConnect();
  const existing = await User.findOne({ email: data.email.toLowerCase() });
  if (existing) throw new Error("Email already in use");
  const passwordHash = await bcrypt.hash(data.password, 10);
  const doc = await User.create({
    name: data.name,
    email: data.email.toLowerCase(),
    passwordHash,
    role: data.role,
    active: data.active,
    failedLoginAttempts: 0,
    lockedUntil: null,
    passwordChangeRequired: true,
    passwordChangedAt: null,
  });
  revalidatePath("/employees");
  return serializeUser(doc.toObject() as never);
}

export async function updateUser(id: string, input: UserUpdateInput) {
  await requireAdmin();
  const data = updateSchema.parse(input);
  await dbConnect();
  const doc = await User.findById(id);
  if (!doc) throw new Error("User not found");
  doc.name = data.name;
  doc.email = data.email.toLowerCase();
  doc.role = data.role;
  doc.active = data.active;
  if (data.password && data.password.length >= 6) {
    doc.passwordHash = await bcrypt.hash(data.password, 10);
    doc.passwordChangeRequired = true;
    doc.passwordChangedAt = null;
    doc.failedLoginAttempts = 0;
    doc.lockedUntil = null;
  }
  await doc.save();
  revalidatePath("/employees");
  return serializeUser(doc.toObject() as never);
}

export async function deactivateUser(id: string) {
  await requireAdmin();
  await dbConnect();
  await User.findByIdAndUpdate(id, { active: false });
  revalidatePath("/employees");
}

export async function activateUser(id: string) {
  await requireAdmin();
  await dbConnect();
  await User.findByIdAndUpdate(id, {
    active: true,
    failedLoginAttempts: 0,
    lockedUntil: null,
  });
  revalidatePath("/employees");
}
