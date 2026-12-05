import { eq, ne, and } from "drizzle-orm";
import { assertWritable } from "@/server/write-gate";
import bcrypt from "bcryptjs";
import type { DB } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";

export function publicUser(u: typeof users.$inferSelect) {
  return {
    id: u.id, username: u.username, displayName: u.displayName,
    role: u.role, isActive: u.isActive, viewOnly: u.viewOnly, createdAt: u.createdAt,
  };
}

export async function listUsers(db: DB) {
  const rows = await db.select().from(users).orderBy(users.username);
  return rows.map(publicUser);
}

export async function createUser(db: DB, actor: Actor, input: {
  username: string; displayName: string; password: string; role: "admin" | "accountant";
  viewOnly?: boolean;
}) {
  assertWritable(actor);
  const [exists] = await db.select({ id: users.id }).from(users)
    .where(eq(users.username, input.username)).limit(1);
  if (exists) throw new ApiError(409, "USERNAME_EXISTS", "Tên đăng nhập đã tồn tại", "username");
  const [row] = await db.insert(users).values({
    username: input.username, displayName: input.displayName,
    passwordHash: await bcrypt.hash(input.password, 12), role: input.role,
    viewOnly: input.viewOnly ?? false,
  }).returning();
  await writeAudit(db, actor, "USER_CREATE", "user", row.id, row.displayName, { role: row.role, viewOnly: row.viewOnly });
  return publicUser(row);
}

export async function updateUser(db: DB, actor: Actor, id: string, input: {
  displayName?: string; role?: "admin" | "accountant"; isActive?: boolean; password?: string;
  viewOnly?: boolean;
}) {
  assertWritable(actor);
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u) throw new ApiError(404, "NOT_FOUND", "Không thấy tài khoản");
  // Khong tu khoa tai khoan admin dang hoat dong cuoi cung
  const demotingOrDeactivating =
    (input.role !== undefined && input.role !== "admin" && u.role === "admin") ||
    (input.isActive === false && u.role === "admin");
  if (demotingOrDeactivating) {
    const others = await db.select({ id: users.id }).from(users)
      .where(and(eq(users.role, "admin"), eq(users.isActive, true), ne(users.id, id)));
    if (others.length === 0) {
      throw new ApiError(422, "LAST_ADMIN", "Không thể hạ quyền/khóa Quản trị đang hoạt động cuối cùng");
    }
  }
  const patch: Partial<typeof users.$inferInsert> = { updatedAt: new Date().toISOString() };
  const changes: Record<string, unknown> = {};
  if (input.displayName !== undefined) { patch.displayName = input.displayName; changes.displayName = { from: u.displayName, to: input.displayName }; }
  if (input.role !== undefined) { patch.role = input.role; changes.role = { from: u.role, to: input.role }; }
  if (input.isActive !== undefined) { patch.isActive = input.isActive; changes.isActive = { from: u.isActive, to: input.isActive }; }
  if (input.viewOnly !== undefined) { patch.viewOnly = input.viewOnly; changes.viewOnly = { from: u.viewOnly, to: input.viewOnly }; }
  if (input.password !== undefined) { patch.passwordHash = await bcrypt.hash(input.password, 12); changes.password = "đã đặt lại"; }
  const [row] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
  await writeAudit(db, actor, "USER_UPDATE", "user", row.id, row.displayName, changes);
  return publicUser(row);
}
