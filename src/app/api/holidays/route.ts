import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { holidayCreateSchema } from "@/lib/schemas";
import { listHolidays, addHoliday, ensureHolidayYear } from "@/server/services/regime";

export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const year = Number(new URL(req.url).searchParams.get("year") ?? new Date().getFullYear());
    await ensureHolidayYear(db, actor, year);
    return Response.json({ year, holidays: await listHolidays(db, year) });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, holidayCreateSchema);
    return Response.json({ holiday: await addHoliday(db, actor, input) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
