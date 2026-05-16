import { withAuth } from "next-auth/middleware";

const cookieAcrossDevTunnel =
  process.env.NEXTAUTH_FORCE_NONSECURE_COOKIES === "true";

export const proxy = withAuth({
  pages: {
    signIn: "/login",
  },
  ...(cookieAcrossDevTunnel
    ? {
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
        },
      }
    : {}),
});

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - api/auth (NextAuth routes)
     * - _next/static, _next/image
     * - favicon, public assets
     * - /login
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|login).*)",
  ],
};
