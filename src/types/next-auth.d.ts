import type { DefaultSession } from "next-auth";
import type { Role } from "@/lib/constants";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
      forcePasswordChange?: boolean;
      passwordChangeRequired?: boolean;
    };
  }

  interface User {
    role?: Role;
    forcePasswordChange?: boolean;
    passwordChangeRequired?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    role?: Role;
    forcePasswordChange?: boolean;
    passwordChangeRequired?: boolean;
  }
}
