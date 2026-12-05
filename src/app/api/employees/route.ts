import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { employeeCreateSchema } from "@/lib/schemas";
import { listEmployees, createEmployee } from "@/server/services/employees";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const url = new URL(req.url);
    const rows = await listEmployees(db, {
      status: url.searchParams.get("status") ?? undefined,
      month: url.searchParams.get("month") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });
    return Response.json({ employees: rows });
  } catch (e) { return errorResponse(e); }
}
export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, employeeCreateSchema);
    const emp = await createEmployee(db, actor, input);
    return Response.json({ employee: emp }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
