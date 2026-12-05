import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { attendanceLockSchema } from "@/lib/schemas";
import { setMonthLocked } from "@/server/services/attendance";

export async function POST(req: Request) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, attendanceLockSchema);
    return Response.json(await setMonthLocked(db, actor, input.month, input.locked));
  } catch (e) { return errorResponse(e); }
}
