import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { statusChangeSchema } from "@/lib/schemas";
import { changeStatus } from "@/server/services/employees";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    const input = await parseBody(req, statusChangeSchema);
    return Response.json({ employee: await changeStatus(db, actor, id, input) });
  } catch (e) { return errorResponse(e); }
}
