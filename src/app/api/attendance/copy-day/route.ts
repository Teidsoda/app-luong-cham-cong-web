import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { attendanceCopyDaySchema } from "@/lib/schemas";
import { copyDay } from "@/server/services/attendance";

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, attendanceCopyDaySchema);
    return Response.json(await copyDay(db, actor, input));
  } catch (e) { return errorResponse(e); }
}
