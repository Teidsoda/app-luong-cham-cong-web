import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { payrollCloseSchema } from "@/lib/schemas";
import { closePeriod } from "@/server/services/payroll";

export async function POST(req: Request) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, payrollCloseSchema);
    return Response.json(await closePeriod(db, actor, input.month));
  } catch (e) { return errorResponse(e); }
}
