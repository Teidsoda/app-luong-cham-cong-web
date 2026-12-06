import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { calcSettingsSchema } from "@/lib/schemas";
import { getCalcSettings, updateCalcSettings } from "@/server/services/calc-settings";

/** Cai dat gia tri hien hanh (Thay doi so 3 — SPEC-KHUNG-TINH-MOI Muc 4):
 * doc cho moi vai dang nhap; sua qua cong chi-xem theo tai khoan o tang service. */
export async function GET() {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    return Response.json({ settings: await getCalcSettings(db) });
  } catch (e) { return errorResponse(e); }
}

export async function PUT(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, calcSettingsSchema);
    return Response.json({ settings: await updateCalcSettings(db, actor, input) });
  } catch (e) { return errorResponse(e); }
}
