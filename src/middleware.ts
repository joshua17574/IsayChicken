export { default } from "next-auth/middleware";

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
