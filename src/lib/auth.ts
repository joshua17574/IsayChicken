import bcrypt from "bcryptjs";
import NextAuth, { type NextAuthConfig, type Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { cache } from "react";

import {
  authLoginLimiter,
  buildLoginAttemptKey,
} from "@/lib/login-rate-limit";
import { authConfig } from "@/lib/auth-config";
import { ensureBootstrapAdmin } from "@/lib/bootstrap-admin";
import { dbConnect } from "@/lib/mongodb";
import { mustChangePassword } from "@/lib/password-change";
import User from "@/models/User";
import type { Role } from "@/lib/constants";
import { canAccessPermission, type Permission } from "@/lib/permissions";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;

async function recordFailedLogin(userId: string) {
  // Atomic increment + lockout via an aggregation pipeline so two parallel
  // wrong-password attempts can't both read the same pre-increment value.
  const lockoutUntil = new Date(Date.now() + ACCOUNT_LOCKOUT_MS);
  await User.findOneAndUpdate(
    { _id: userId },
    [
      {
        $set: {
          failedLoginAttempts: {
            $add: [{ $ifNull: ["$failedLoginAttempts", 0] }, 1],
          },
        },
      },
      {
        $set: {
          lockedUntil: {
            $cond: [
              { $gte: ["$failedLoginAttempts", MAX_FAILED_LOGIN_ATTEMPTS] },
              lockoutUntil,
              { $ifNull: ["$lockedUntil", null] },
            ],
          },
        },
      },
    ],
  );
}

async function clearFailedLoginState(userId: string) {
  await User.findByIdAndUpdate(userId, {
    $set: { failedLoginAttempts: 0, lockedUntil: null },
  });
}

export const authOptions = {
  ...authConfig,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const username =
          typeof credentials?.username === "string"
            ? credentials.username.trim().toLowerCase()
            : "";
        const password =
          typeof credentials?.password === "string" ? credentials.password : "";
        if (!username || !password) return null;

        const key = buildLoginAttemptKey(username, request);
        if ((await authLoginLimiter.check(key)).limited) return null;
        await dbConnect();
        await ensureBootstrapAdmin(username, password);
        const user = await User.findOne({ username });
        if (!user || !user.active) return null;
        if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) return null;

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) {
          await recordFailedLogin(String(user._id));
          return null;
        }

        await Promise.all([
          authLoginLimiter.clear(key),
          clearFailedLoginState(String(user._id)),
        ]);
        const force = mustChangePassword(user);
        return {
          id: String(user._id),
          name: user.name,
          username: user.username,
          role: user.role,
          forcePasswordChange: force,
        };
      },
    }),
  ],
} satisfies NextAuthConfig;

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth(authOptions);

export const getCurrentUser = cache(async function getCurrentUser() {
  const session = await auth();
  if (!session?.user) return null;
  const u = session.user as Session["user"] & { id?: string; role?: Role };
  if (!u.id) return null;

  let user;
  try {
    await dbConnect();
    user = await User.findById(u.id).lean();
  } catch {
    return null;
  }
  if (!user || !user.active) return null;
  if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) return null;

  return {
    id: String(user._id),
    name: user.name ?? "",
    username: user.username ?? "",
    role: (user.role ?? "cashier") as Role,
    branchId: user.branchId ?? "main",
    allowedBranchIds: user.allowedBranchIds ?? [],
    forcePasswordChange: mustChangePassword(user),
  };
});

export function canAccess(
  role: Role | undefined | null,
  allowed: Role[],
): boolean {
  if (!role) return false;
  if (role === "admin") return true;
  return allowed.includes(role);
}

export async function requireUser(allowed?: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (allowed && !canAccess(user.role, allowed)) {
    throw new Error("Forbidden");
  }
  return user;
}

export async function requirePermission(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!canAccessPermission(user.role, permission)) {
    throw new Error("Forbidden");
  }
  return user;
}
