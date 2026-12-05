import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { getAttendanceMonth } from "@/server/services/attendance";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const month = new URL(req.url).searchParams.get("month") ?? new Date().toISOString().slice(0, 7);
    return Response.json(await getAttendanceMonth(db, month));
  } catch (e) { return errorResponse(e); }
}
