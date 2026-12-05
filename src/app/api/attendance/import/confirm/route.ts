import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { importConfirmSchema } from "@/lib/schemas";
import { applyImport } from "@/server/services/attendance";

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, importConfirmSchema);
    const rec = await applyImport(db, actor, {
      month: input.month, fileName: input.fileName,
      people: input.people, report: input.report as Record<string, unknown>,
    });
    return Response.json({ import: rec }, { status: 201 });
  } catch (e) { return errorResponse(e); }
}
