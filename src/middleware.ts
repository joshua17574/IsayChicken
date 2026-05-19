import NextAuth from "next-auth";
import { NextResponse } from "next/server";

import { authConfig } from "@/lib/auth-config";
import { mustChangePassword } from "@/lib/password-change";

const { auth } = NextAuth(authConfig);

export default auth((request) => {
  const { pathname } = request.nextUrl;
  const isLoggedIn = Boolean(request.auth?.user);
  const requiresPasswordChange = mustChangePassword(request.auth?.user);

  if (!isLoggedIn && pathname !== "/login") {
    const loginUrl = new URL("/login", request.nextUrl);
    loginUrl.searchParams.set("callbackUrl", request.nextUrl.href);
    return NextResponse.redirect(loginUrl);
  }

  if (isLoggedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/dashboard", request.nextUrl));
  }

  if (requiresPasswordChange && pathname !== "/change-password") {
    return NextResponse.redirect(new URL("/change-password", request.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  // `api/payments/paymongo/webhook` is excluded so PayMongo's signed,
  // unauthenticated webhook POST is not redirected to /login by the
  // auth middleware. The route enforces its own HMAC signature check.
  matcher: [
    "/((?!api/auth|api/payments/paymongo/webhook|_next/static|_next/image|favicon.ico).*)",
  ],
};
