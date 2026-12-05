import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { payrollUncloseSchema } from "@/lib/schemas";
import { unclosePeriod } from "@/server/services/payroll";

export async function POST(req: Request) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, payrollUncloseSchema);
    return Response.json(await unclosePeriod(db, actor, input));
  } catch (e) { return errorResponse(e); }
}
