import type { NextAuthConfig, Session } from "next-auth";
import type { JWT } from "next-auth/jwt";

import type { Role } from "@/lib/constants";

export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
export const SESSION_UPDATE_AGE_SECONDS = 60 * 60;

const cookieAcrossDevTunnel =
  process.env.NEXTAUTH_FORCE_NONSECURE_COOKIES === "true";

if (cookieAcrossDevTunnel && process.env.NODE_ENV === "production") {
  throw new Error(
    "NEXTAUTH_FORCE_NONSECURE_COOKIES must not be set in production. " +
      "It disables Secure cookies and a fixed cookie name across HTTP/HTTPS, " +
      "which is only safe for local dev or dev tunnels.",
  );
}

type AppUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  forcePasswordChange: boolean;
  passwordChangeRequired: boolean;
};

type AuthToken = JWT & {
  role?: Role;
  uid?: string;
  forcePasswordChange?: boolean;
  passwordChangeRequired?: boolean;
};

export const authConfig = {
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
            name: "authjs.session-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
          csrfToken: {
            name: "authjs.csrf-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
          callbackUrl: {
            name: "authjs.callback-url",
            options: {
              sameSite: "lax" as const,
              path: "/",
              secure: false,
            },
          },
        },
      }
    : {}),
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      const t = token as AuthToken;
      if (user) {
        const appUser = user as AppUser;
        t.role = appUser.role;
        t.uid = appUser.id;
        const mustChange = Boolean(
          appUser.forcePasswordChange || appUser.passwordChangeRequired,
        );
        t.forcePasswordChange = mustChange;
        t.passwordChangeRequired = mustChange;
      }
      return token;
    },
    async session({ session, token }) {
      const t = token as AuthToken;
      if (session.user) {
        session.user.id = t.uid ?? "";
        session.user.role = (t.role ?? "cashier") as Role;
        session.user.forcePasswordChange = Boolean(
          t.forcePasswordChange || t.passwordChangeRequired,
        );
        session.user.passwordChangeRequired = Boolean(
          t.forcePasswordChange || t.passwordChangeRequired,
        );
      }
      return session;
    },
  },
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
} satisfies NextAuthConfig;
