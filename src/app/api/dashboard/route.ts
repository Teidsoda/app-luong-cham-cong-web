import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { getDashboard } from "@/server/services/dashboard";

export async function GET() {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    return Response.json(await getDashboard(db));
  } catch (e) { return errorResponse(e); }
}
