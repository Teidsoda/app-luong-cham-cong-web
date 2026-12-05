import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse, ApiError } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { paramCreateSchema, monthSchema } from "@/lib/schemas";
import { getParamsAt, addParamRow } from "@/server/services/regime";
import { currentMonth } from "@/lib/labels";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const url = new URL(req.url);
    const raw = url.searchParams.get("month") ?? currentMonth();
    const parsed = monthSchema.safeParse(raw);
    if (!parsed.success) throw new ApiError(422, "VALIDATION", "Tháng phải dạng YYYY-MM", "month");
    const params = await getParamsAt(db, parsed.data);
    return Response.json({ month: parsed.data, params });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, paramCreateSchema);
    return Response.json({ param: await addParamRow(db, actor, input) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
