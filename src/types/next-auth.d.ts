import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/constants";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      username?: string;
      role: Role;
      forcePasswordChange?: boolean;
      /** @deprecated kept so mustChangePassword() can still read legacy JWTs */
      passwordChangeRequired?: boolean;
    };
  }

  interface User {
    username?: string;
    role?: Role;
    forcePasswordChange?: boolean;
    /** @deprecated kept so mustChangePassword() can still read legacy DB rows */
    passwordChangeRequired?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    username?: string;
    role?: Role;
    forcePasswordChange?: boolean;
    /** @deprecated kept so mustChangePassword() can still read legacy JWTs */
    passwordChangeRequired?: boolean;
  }
}
