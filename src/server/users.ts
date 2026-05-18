"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getCurrentUser, requirePermission } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { dbConnect } from "@/lib/mongodb";
import { BCRYPT_ROUNDS, assertPasswordPolicy, validatePasswordPolicy } from "@/lib/password-policy";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { ROLES } from "@/lib/constants";
import { serializeUser } from "@/lib/serializers";
import {
  type ActionResult,
  actionError,
  actionErrorFrom,
  actionOk,
} from "@/server/action-result";
import type { AuditAction } from "@/models/AuditLog";
import User from "@/models/User";
import type { SerializedUser } from "@/types";

const passwordSchema = z.string().superRefine((password, ctx) => {
  const error = validatePasswordPolicy(password);
  if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
});

const usernameSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9._-]+$/i, "Username can only contain letters, numbers, dots, underscores, and hyphens");

const createSchema = z.object({
  name: z.string().trim().min(1),
  username: usernameSchema,
  password: passwordSchema,
  role: z.enum(ROLES),
  active: z.boolean().optional().default(true),
  forcePasswordChange: z.boolean().optional().default(true),
  branchId: z.string().trim().min(1).optional().default("main"),
  allowedBranchIds: z.array(z.string().trim().min(1)).optional().default([]),
});

const updateSchema = z.object({
  name: z.string().trim().min(1),
  username: usernameSchema,
  password: z.string().optional().default("").superRefine((password, ctx) => {
    if (!password) return;
    const error = validatePasswordPolicy(password);
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
  }),
  role: z.enum(ROLES),
  active: z.union([z.boolean(), z.string()]).transform((v) => v === true || v === "true" || v === "on"),
  forcePasswordChange: z.boolean().optional(),
  branchId: z.string().trim().min(1).optional(),
  allowedBranchIds: z.array(z.string().trim().min(1)).optional(),
});

const resetPasswordSchema = z.object({
  password: passwordSchema,
  forcePasswordChange: z.boolean().optional().default(true),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
});

export type UserCreateInput = z.input<typeof createSchema>;
export type UserUpdateInput = z.input<typeof updateSchema>;

export type UserMutationResult = ActionResult<SerializedUser>;
export type UserActionResult = ActionResult<undefined>;


async function requireManageUsers() {
  return requirePermission(PERMISSIONS.MANAGE_USERS);
}

async function writeAuditLog({ action, actor, target, metadata = {} }: { action: AuditAction; actor: Awaited<ReturnType<typeof getCurrentUser>>; target?: { _id?: unknown; username?: string | null } | null; metadata?: Record<string, unknown> }) {
  await logAudit({
    action,
    actor: actor ? { id: actor.id, username: actor.username } : null,
    targetUserId: target?._id ? String(target._id) : null,
    targetUsername: target?.username ?? null,
    metadata,
  });
}

async function enforceUserMutationRateLimit(
  actor: Awaited<ReturnType<typeof getCurrentUser>>,
  scope: string,
  limit = 30,
): Promise<{ ok: false; error: string } | null> {
  const result = await checkRateLimit({
    key: rateLimitKey(scope, actor?.id ?? actor?.username ?? null),
    limit,
    windowMs: 60_000,
  });
  if (result.allowed) return null;
  return { ok: false, error: "Too many requests. Try again in a minute." };
}

async function assertNotLastActiveAdmin(id: string, nextRole: string, nextActive: boolean) {
  const existing = await User.findById(id).lean();
  if (!existing) throw new Error("User not found");
  const isCurrentlyActiveAdmin = existing.role === "admin" && existing.active;
  const remainsActiveAdmin = nextRole === "admin" && nextActive;
  if (!isCurrentlyActiveAdmin || remainsActiveAdmin) return;
  const otherActiveAdmins = await User.countDocuments({ _id: { $ne: id }, role: "admin", active: true });
  if (otherActiveAdmins === 0) throw new Error("Cannot deactivate or demote the last active admin");
}

export async function listUsers(): Promise<SerializedUser[]> {
  await requireManageUsers();
  await dbConnect();
  const docs = await User.find().sort({ createdAt: -1 }).lean();
  return docs.map((d) => serializeUser(d as never));
}

const USERS_ROLE_VALUES = new Set<string>(ROLES);

export type ListUsersPagedInput = {
  role?: string;
  page?: number;
  limit?: number;
};

export type ListUsersPagedResult = {
  items: SerializedUser[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export async function listUsersPaged(
  input: ListUsersPagedInput = {},
): Promise<ListUsersPagedResult> {
  await requireManageUsers();
  await dbConnect();
  const limit = Math.max(1, Math.min(200, Math.floor(input.limit ?? 10)));
  const page = Math.max(1, Math.floor(input.page ?? 1));
  const query: Record<string, unknown> = {};
  if (input.role && USERS_ROLE_VALUES.has(input.role)) {
    query.role = input.role;
  }
  const total = await User.countDocuments(query);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const docs = await User.find(query)
    .sort({ createdAt: -1 })
    .skip((safePage - 1) * limit)
    .limit(limit)
    .lean();
  return {
    items: docs.map((d) => serializeUser(d as never)),
    total,
    page: safePage,
    limit,
    totalPages,
  };
}

export async function createUser(
  input: UserCreateInput,
): Promise<UserMutationResult> {
  try {
    const actor = await requireManageUsers();
    const data = createSchema.parse(input);
    await dbConnect();
    const username = data.username.toLowerCase();
    const existing = await User.findOne({ username });
    if (existing) return actionError("Username already in use");
    const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    const doc = await User.create({
      name: data.name,
      username,
      passwordHash,
      role: data.role,
      active: data.active,
      failedLoginAttempts: 0,
      lockedUntil: null,
      forcePasswordChange: data.forcePasswordChange,
      passwordChangeRequired: data.forcePasswordChange,
      passwordChangedAt: null,
      branchId: data.branchId,
      allowedBranchIds: data.allowedBranchIds,
    });
    await writeAuditLog({ action: "user.create", actor, target: doc, metadata: { role: data.role, active: data.active, forcePasswordChange: data.forcePasswordChange } });
    revalidatePath("/employees");
    return actionOk(serializeUser(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to create user");
  }
}

export async function updateUser(
  id: string,
  input: UserUpdateInput,
): Promise<UserMutationResult> {
  try {
    const actor = await requireManageUsers();
    const data = updateSchema.parse(input);
    await dbConnect();
    await assertNotLastActiveAdmin(id, data.role, data.active);
    const doc = await User.findById(id);
    if (!doc) return actionError("User not found");
    const before = { name: doc.name, username: doc.username, role: doc.role, active: doc.active };
    doc.name = data.name;
    doc.username = data.username.toLowerCase();
    doc.role = data.role;
    doc.active = data.active;
    if (typeof data.forcePasswordChange === "boolean") {
      doc.forcePasswordChange = data.forcePasswordChange;
      doc.passwordChangeRequired = data.forcePasswordChange;
    }
    if (typeof data.branchId === "string") {
      doc.branchId = data.branchId;
    }
    if (Array.isArray(data.allowedBranchIds)) {
      doc.allowedBranchIds = data.allowedBranchIds;
    }
    if (data.password) {
      doc.passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
      doc.forcePasswordChange = true;
      doc.passwordChangeRequired = true;
      doc.passwordChangedAt = null;
      doc.failedLoginAttempts = 0;
      doc.lockedUntil = null;
    }
    await doc.save();
    await writeAuditLog({ action: "user.update", actor, target: doc, metadata: { before, passwordReset: Boolean(data.password) } });
    revalidatePath("/employees");
    return actionOk(serializeUser(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to update user");
  }
}

export async function deactivateUser(id: string): Promise<UserActionResult> {
  try {
    const actor = await requireManageUsers();
    await dbConnect();
    await assertNotLastActiveAdmin(id, "cashier", false);
    const doc = await User.findByIdAndUpdate(id, { active: false }, { new: true });
    if (!doc) return actionError("User not found");
    await writeAuditLog({ action: "user.deactivate", actor, target: doc });
    revalidatePath("/employees");
    return actionOk(undefined);
  } catch (err) {
    return actionErrorFrom(err, "Failed to deactivate user");
  }
}

export async function deleteUser(id: string): Promise<UserActionResult> {
  try {
    const actor = await requireManageUsers();
    if (actor && actor.id === id) {
      return actionError("You cannot delete your own account");
    }
    await dbConnect();
    await assertNotLastActiveAdmin(id, "cashier", false);
    const doc = await User.findById(id);
    if (!doc) return actionError("User not found");
    const snapshot = {
      name: doc.name,
      username: doc.username,
      role: doc.role,
      active: doc.active,
    };
    await doc.deleteOne();
    await writeAuditLog({
      action: "user.delete",
      actor,
      target: { _id: doc._id, username: doc.username },
      metadata: snapshot,
    });
    revalidatePath("/employees");
    return actionOk(undefined);
  } catch (err) {
    return actionErrorFrom(err, "Failed to delete user");
  }
}

export async function activateUser(id: string): Promise<UserActionResult> {
  try {
    const actor = await requireManageUsers();
    await dbConnect();
    const doc = await User.findByIdAndUpdate(id, { active: true, failedLoginAttempts: 0, lockedUntil: null }, { new: true });
    if (!doc) return actionError("User not found");
    await writeAuditLog({ action: "user.activate", actor, target: doc });
    revalidatePath("/employees");
    return actionOk(undefined);
  } catch (err) {
    return actionErrorFrom(err, "Failed to activate user");
  }
}

export async function resetUserPassword(
  id: string,
  input: z.infer<typeof resetPasswordSchema>,
): Promise<UserMutationResult> {
  try {
    const actor = await requireManageUsers();
    const rateLimited = await enforceUserMutationRateLimit(
      actor,
      "users.reset-password",
      10,
    );
    if (rateLimited) return rateLimited;
    const data = resetPasswordSchema.parse(input);
    await dbConnect();
    const doc = await User.findById(id);
    if (!doc) return actionError("User not found");
    doc.passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);
    doc.forcePasswordChange = data.forcePasswordChange;
    doc.passwordChangeRequired = data.forcePasswordChange;
    doc.passwordChangedAt = null;
    doc.failedLoginAttempts = 0;
    doc.lockedUntil = null;
    await doc.save();
    await writeAuditLog({ action: "user.password_reset", actor, target: doc, metadata: { forcePasswordChange: data.forcePasswordChange } });
    revalidatePath("/employees");
    return actionOk(serializeUser(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to reset password");
  }
}

const updateMyProfileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
});

export type UpdateMyProfileResult = ActionResult<SerializedUser>;

export async function updateMyProfile(
  input: z.infer<typeof updateMyProfileSchema>,
): Promise<UpdateMyProfileResult> {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return actionError("Unauthorized");
    const rateLimited = await enforceUserMutationRateLimit(
      currentUser,
      "users.update-my-profile",
      20,
    );
    if (rateLimited) return rateLimited;
    const data = updateMyProfileSchema.parse(input);
    await dbConnect();
    const doc = await User.findById(currentUser.id);
    if (!doc || !doc.active) return actionError("User not found");
    const before = { name: doc.name };
    doc.name = data.name;
    await doc.save();
    await writeAuditLog({
      action: "user.update",
      actor: currentUser,
      target: doc,
      metadata: { self: true, before },
    });
    revalidatePath("/profile/edit");
    return actionOk(serializeUser(doc.toObject() as never));
  } catch (err) {
    return actionErrorFrom(err, "Failed to update profile");
  }
}

export async function changeMyPassword(
  input: z.infer<typeof changePasswordSchema>,
): Promise<UserActionResult> {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return actionError("Unauthorized");
    const rateLimited = await enforceUserMutationRateLimit(
      currentUser,
      "users.change-my-password",
      10,
    );
    if (rateLimited) return rateLimited;
    const data = changePasswordSchema.parse(input);
    assertPasswordPolicy(data.newPassword);
    await dbConnect();
    const doc = await User.findById(currentUser.id);
    if (!doc || !doc.active) return actionError("User not found");
    const ok = await bcrypt.compare(data.currentPassword, doc.passwordHash);
    if (!ok) return actionError("Current password is incorrect");
    doc.passwordHash = await bcrypt.hash(data.newPassword, BCRYPT_ROUNDS);
    doc.forcePasswordChange = false;
    doc.passwordChangeRequired = false;
    doc.passwordChangedAt = new Date();
    doc.failedLoginAttempts = 0;
    doc.lockedUntil = null;
    await doc.save();
    await writeAuditLog({ action: "user.password_change", actor: currentUser, target: doc });
    return actionOk(undefined);
  } catch (err) {
    return actionErrorFrom(err, "Failed to change password");
  }
}
