import type { NextAuthConfig } from "next-auth";

// Cau hinh nhe, an toan cho middleware (khong cham DB).
export const authConfig: NextAuthConfig = {
  // App tu host (khong qua Vercel): tin host cua chinh may chu.
  trustHost: true,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: string }).role;
        token.username = (user as { username?: string }).username;
        token.viewOnly = (user as { viewOnly?: boolean }).viewOnly ?? false;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { role?: string }).role = token.role as string;
        (session.user as { username?: string }).username = token.username as string;
        (session.user as { viewOnly?: boolean }).viewOnly = (token.viewOnly as boolean | undefined) ?? false;
        session.user.id = token.sub ?? "";
      }
      return session;
    },
  },
};
