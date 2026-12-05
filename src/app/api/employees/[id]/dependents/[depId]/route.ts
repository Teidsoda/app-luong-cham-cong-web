import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { dependentSchema } from "@/lib/schemas";
import { updateDependent, removeDependent } from "@/server/services/employees";

type P = { params: Promise<{ id: string; depId: string }> };
export async function PATCH(req: Request, { params }: P) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id, depId } = await params;
    const input = await parseBody(req, dependentSchema);
    return Response.json({ dependent: await updateDependent(db, actor, id, depId, input) });
  } catch (e) { return errorResponse(e); }
}
export async function DELETE(_req: Request, { params }: P) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id, depId } = await params;
    return Response.json(await removeDependent(db, actor, id, depId));
  } catch (e) { return errorResponse(e); }
}
