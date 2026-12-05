import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { dependentSchema } from "@/lib/schemas";
import { listDependents, addDependent } from "@/server/services/employees";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    return Response.json({ dependents: await listDependents(db, id) });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    const input = await parseBody(req, dependentSchema);
    return Response.json({ dependent: await addDependent(db, actor, id, input) }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
