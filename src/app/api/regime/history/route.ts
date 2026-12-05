import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse, ApiError } from "@/lib/errors";
import { paramHistory } from "@/server/services/regime";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const key = new URL(req.url).searchParams.get("key");
    if (!key) throw new ApiError(422, "VALIDATION", "Thiếu key tham số", "key");
    return Response.json({ history: await paramHistory(db, key) });
  } catch (e) { return errorResponse(e); }
}
