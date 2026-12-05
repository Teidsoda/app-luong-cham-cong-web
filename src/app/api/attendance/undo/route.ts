import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { attendanceMonthSchema } from "@/lib/schemas";
import { undoLastEdit } from "@/server/services/attendance";

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, attendanceMonthSchema);
    return Response.json(await undoLastEdit(db, actor, input.month));
  } catch (e) { return errorResponse(e); }
}
