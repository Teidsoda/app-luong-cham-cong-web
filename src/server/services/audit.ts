import { desc, eq, count } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";

export async function listAuditLogs(db: DB, opts: { page?: number; pageSize?: number; action?: string }) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
  const where = opts.action ? eq(auditLogs.action, opts.action) : undefined;
  const rows = await db.select().from(auditLogs).where(where)
    .orderBy(desc(auditLogs.createdAt))
    .limit(pageSize).offset((page - 1) * pageSize);
  const [{ total }] = await db.select({ total: count() }).from(auditLogs).where(where);
  return { rows, page, pageSize, total };
}
