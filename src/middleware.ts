import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

// Versão lite do auth pra rodar no Edge runtime do middleware (sem DB).
// Apenas valida o JWT — autorização real está em auth.ts.
const { auth } = NextAuth({
  providers: [
    Credentials({
      // Stub — middleware nunca chama authorize; só decodifica o JWT.
      async authorize() {
        return null;
      },
    }),
  ],
  session: { strategy: "jwt" },
  trustHost: true,
  callbacks: {
    // The Edge "lite" config still needs to surface role/mustChangePassword
    // from the JWT into req.auth.user, otherwise the checks below see
    // undefined (admin routes redirect to home; forced password change skipped).
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.mustChangePassword = user.mustChangePassword;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as "partner" | "admin";
        session.user.mustChangePassword = token.mustChangePassword as boolean;
      }
      return session;
    },
  },
});

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = !!req.auth;
  const isPublic =
    pathname === "/login" ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/healthz") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/opengraph-image") ||
    pathname.startsWith("/icon") ||
    pathname.startsWith("/favicon");

  if (!isLoggedIn && !isPublic) {
    const url = new URL("/login", req.nextUrl);
    return Response.redirect(url);
  }

  if (
    isLoggedIn &&
    req.auth?.user?.mustChangePassword &&
    !pathname.startsWith("/conta/senha") &&
    !pathname.startsWith("/api/auth")
  ) {
    return Response.redirect(new URL("/conta/senha", req.nextUrl));
  }

  if (
    isLoggedIn &&
    pathname.startsWith("/admin") &&
    req.auth?.user?.role !== "admin"
  ) {
    return Response.redirect(new URL("/", req.nextUrl));
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
