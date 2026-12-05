import { auth } from "./auth";
import { ApiError } from "./errors";
import type { Actor } from "./audit";

export type SessionUser = Actor & { id: string };

export async function requireUser(): Promise<SessionUser> {
  const session = await auth();
  const u = session?.user as { id?: string; username?: string; role?: string; viewOnly?: boolean } | undefined;
  if (!u?.username || !u?.role) throw new ApiError(401, "UNAUTHENTICATED", "Chưa đăng nhập");
  return { id: u.id ?? "", username: u.username, role: u.role, viewOnly: u.viewOnly ?? false };
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Chỉ vai Quản trị mới dùng được chức năng này");
  }
  return user;
}
