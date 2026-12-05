import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDb, ensureDbReady } from "./db";
import { users } from "./db/schema";
import { writeAudit } from "./audit";
import { isLoginLocked, recordLoginFailure, clearLoginFailures } from "./login-guard";

import { authConfig } from "./auth.config";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { username: {}, password: {} },
      async authorize(creds) {
        const username = String(creds?.username ?? "").trim();
        const password = String(creds?.password ?? "");
        if (!username || !password) return null;
        const key = username.toLowerCase();
        // Khoa tam thoi do dang nhap sai nhieu lan: tu choi ke ca mat khau dung.
        if (isLoginLocked(key)) return null;
        await ensureDbReady();
        const db = await getDb();
        const [u] = await db.select().from(users).where(eq(users.username, username)).limit(1);
        if (!u || !u.isActive) { recordLoginFailure(key); return null; }
        const ok = await bcrypt.compare(password, u.passwordHash);
        if (!ok) { recordLoginFailure(key); return null; }
        clearLoginFailures(key);
        await writeAudit(db, { username: u.username, role: u.role }, "LOGIN", "user", u.id, u.displayName);
        return {
          id: u.id, name: u.displayName, email: u.username,
          role: u.role, username: u.username, viewOnly: u.viewOnly,
        };
      },
    }),
  ],
});
