import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { userUpdateSchema } from "@/lib/schemas";
import { updateUser } from "@/server/services/users";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    const input = await parseBody(req, userUpdateSchema);
    return Response.json({ user: await updateUser(db, actor, id, input) });
  } catch (e) { return errorResponse(e); }
}
