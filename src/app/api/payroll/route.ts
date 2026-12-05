import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { monthSchema } from "@/lib/schemas";
import {
  getPeriod, checkPayrollInputs, computePayroll, listPayrollEntries,
} from "@/server/services/payroll";
import { ApiError } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const month = monthSchema.parse(new URL(req.url).searchParams.get("month") ?? "");
    const period = await getPeriod(db, month);
    const checks = await checkPayrollInputs(db, month);
    let slips: unknown[] = [];
    let fromClosed = false;
    try {
      const r = await computePayroll(db, month);
      slips = r.slips; fromClosed = r.fromClosed;
    } catch (e) {
      if (!(e instanceof ApiError && e.code === "PAYROLL_INPUT_ERRORS")) throw e;
    }
    const entries = await listPayrollEntries(db, month);
    return Response.json({ period, checks, slips, fromClosed, entries });
  } catch (e) { return errorResponse(e); }
}
