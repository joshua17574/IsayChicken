import bcrypt from "bcryptjs";
import type { NextAuthOptions, Session } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import type { JWT } from "next-auth/jwt";

import {
  authLoginLimiter,
  buildLoginAttemptKey,
} from "@/lib/login-rate-limit";
import { dbConnect } from "@/lib/mongodb";
import User from "@/models/User";
import type { Role } from "@/lib/constants";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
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
        if (authLoginLimiter.check(key).limited) return null;
        await dbConnect();
        const user = await User.findOne({
          email: credentials.email.toLowerCase(),
        });
        if (!user || !user.active) return null;
        const ok = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!ok) return null;
        authLoginLimiter.clear(key);
        return {
          id: String(user._id),
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        (token as JWT & { role?: Role; uid?: string }).role = (
          user as { role?: Role }
        ).role;
        (token as JWT & { role?: Role; uid?: string }).uid = (
          user as { id?: string }
        ).id;
      }
      return token;
    },
    async session({ session, token }) {
      const t = token as JWT & { role?: Role; uid?: string };
      if (session.user) {
        const u = session.user as Session["user"] & {
          id?: string;
          role?: Role;
        };
        u.id = t.uid ?? "";
        u.role = (t.role ?? "cashier") as Role;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;
  const u = session.user as Session["user"] & { id?: string; role?: Role };
  return {
    id: u.id ?? "",
    name: u.name ?? "",
    email: u.email ?? "",
    role: (u.role ?? "cashier") as Role,
  };
}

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
