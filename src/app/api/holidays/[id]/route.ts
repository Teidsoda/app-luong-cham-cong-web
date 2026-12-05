import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { removeHoliday } from "@/server/services/regime";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    return Response.json(await removeHoliday(db, actor, id));
  } catch (e) { return errorResponse(e); }
}
