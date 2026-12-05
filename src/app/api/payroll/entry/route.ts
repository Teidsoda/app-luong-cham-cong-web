import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { payrollEntrySchema, payrollEntryDeleteSchema } from "@/lib/schemas";
import { addPayrollEntry, deletePayrollEntry } from "@/server/services/payroll";

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, payrollEntrySchema);
    return Response.json(await addPayrollEntry(db, actor, input), { status: 201 });
  } catch (e) { return errorResponse(e); }
}

export async function DELETE(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, payrollEntryDeleteSchema);
    return Response.json(await deletePayrollEntry(db, actor, input.entryId));
  } catch (e) { return errorResponse(e); }
}
