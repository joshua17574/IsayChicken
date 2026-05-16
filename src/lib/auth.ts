import bcrypt from "bcryptjs";
import type { NextAuthOptions, Session } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import type { JWT } from "next-auth/jwt";
import { cache } from "react";

import {
  authLoginLimiter,
  buildLoginAttemptKey,
} from "@/lib/login-rate-limit";
import { dbConnect } from "@/lib/mongodb";
import User from "@/models/User";
import type { Role } from "@/lib/constants";
import { canAccessPermission, type Permission } from "@/lib/permissions";

const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
const SESSION_UPDATE_AGE_SECONDS = 60 * 60;
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;

type AuthToken = JWT & {
  role?: Role;
  uid?: string;
  forcePasswordChange?: boolean;
  passwordChangeRequired?: boolean;
};

async function recordFailedLogin(userId: string) {
  const user = await User.findById(userId);
  if (!user) return;
  const failedLoginAttempts = (user.failedLoginAttempts ?? 0) + 1;
  user.failedLoginAttempts = failedLoginAttempts;
  if (failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
    user.lockedUntil = new Date(Date.now() + ACCOUNT_LOCKOUT_MS);
  }
  await user.save();
}

async function clearFailedLoginState(userId: string) {
  await User.findByIdAndUpdate(userId, {
    $set: { failedLoginAttempts: 0, lockedUntil: null },
  });
}

// In dev/preview tunnels the connection from the reverse proxy to the dev
// server is plain HTTP. Force a consistent cookie name + non-Secure flag so
// signin (which sees HTTP) and the proxy middleware (which may see HTTPS via
// forwarded headers) agree on the cookie to read.
const cookieAcrossDevTunnel =
  process.env.NEXTAUTH_FORCE_NONSECURE_COOKIES === "true";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
    updateAge: SESSION_UPDATE_AGE_SECONDS,
  },
  jwt: {
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  pages: { signIn: "/login" },
  ...(cookieAcrossDevTunnel
    ? {
        useSecureCookies: false,
        cookies: {
          sessionToken: {
            name: "next-auth.session-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
          csrfToken: {
            name: "next-auth.csrf-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
          callbackUrl: {
            name: "next-auth.callback-url",
            options: {
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
        },
      }
    : {}),
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) return null;
        const key = buildLoginAttemptKey(credentials.email, req);
        if ((await authLoginLimiter.check(key)).limited) return null;
        await dbConnect();
        const user = await User.findOne({ email: credentials.email.toLowerCase() });
        if (!user || !user.active) return null;
        if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) return null;

        const ok = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!ok) {
          await recordFailedLogin(String(user._id));
          return null;
        }

        await Promise.all([authLoginLimiter.clear(key), clearFailedLoginState(String(user._id))]);
        const passwordChangeRequired = Boolean(user.forcePasswordChange || user.passwordChangeRequired);
        return {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
          forcePasswordChange: passwordChangeRequired,
          passwordChangeRequired,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      const t = token as AuthToken;
      if (user) {
        t.role = (user as { role?: Role }).role;
        t.uid = (user as { id?: string }).id;
        const mustChange = Boolean(
          (user as { forcePasswordChange?: boolean; passwordChangeRequired?: boolean }).forcePasswordChange ||
          (user as { forcePasswordChange?: boolean; passwordChangeRequired?: boolean }).passwordChangeRequired,
        );
        t.forcePasswordChange = mustChange;
        t.passwordChangeRequired = mustChange;
      }
      return token;
    },
    async session({ session, token }) {
      const t = token as AuthToken;
      if (session.user) {
        const u = session.user as Session["user"] & {
          id?: string;
          role?: Role;
          forcePasswordChange?: boolean;
          passwordChangeRequired?: boolean;
        };
        u.id = t.uid ?? "";
        u.role = (t.role ?? "cashier") as Role;
        u.forcePasswordChange = Boolean(t.forcePasswordChange || t.passwordChangeRequired);
        u.passwordChangeRequired = Boolean(t.forcePasswordChange || t.passwordChangeRequired);
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export const getCurrentUser = cache(async function getCurrentUser() {
  const session = await getServerSession(authOptions);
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
    email: user.email ?? "",
    role: (user.role ?? "cashier") as Role,
    forcePasswordChange: Boolean(user.forcePasswordChange || user.passwordChangeRequired),
    passwordChangeRequired: Boolean(user.forcePasswordChange || user.passwordChangeRequired),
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

/**
 * Require a specific granular permission (preferred over requireUser with role lists).
 * Uses the ROLE_PERMISSIONS map in permissions.ts as the single source of truth.
 */
export async function requirePermission(permission: Permission) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  if (!canAccessPermission(user.role, permission)) {
    throw new Error("Forbidden");
  }
  return user;
}
