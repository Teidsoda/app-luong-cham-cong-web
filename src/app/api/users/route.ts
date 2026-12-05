import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { userCreateSchema } from "@/lib/schemas";
import { listUsers, createUser } from "@/server/services/users";

export async function GET() {
  try {
    await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    return Response.json({ users: await listUsers(db) });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, userCreateSchema);
    return Response.json({ user: await createUser(db, actor, input) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
