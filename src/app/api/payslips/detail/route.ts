import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { payslipViewSchema } from "@/lib/schemas";
import { viewSlipDetail } from "@/server/services/payslip";
import { getOrgName } from "@/server/services/settings";

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, payslipViewSchema);
    return Response.json(await viewSlipDetail(db, actor, { ...input, orgName: await getOrgName(db) }));
  } catch (e) { return errorResponse(e); }
}
