import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { listAuditLogs } from "@/server/services/audit";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const url = new URL(req.url);
    const result = await listAuditLogs(db, {
      page: Number(url.searchParams.get("page") ?? 1),
      pageSize: Number(url.searchParams.get("pageSize") ?? 20),
      action: url.searchParams.get("action") ?? undefined,
    });
    return Response.json(result);
  } catch (e) { return errorResponse(e); }
}
