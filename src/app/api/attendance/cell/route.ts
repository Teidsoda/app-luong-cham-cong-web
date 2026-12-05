import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { attendanceCellSchema } from "@/lib/schemas";
import { setAttendanceCell } from "@/server/services/attendance";

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, attendanceCellSchema);
    return Response.json(await setAttendanceCell(db, actor, input));
  } catch (e) { return errorResponse(e); }
}
