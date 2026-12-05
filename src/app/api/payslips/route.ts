import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { monthSchema } from "@/lib/schemas";
import { listClosedMonths, getClosedSlips, getYearSummary } from "@/server/services/payslip";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const url = new URL(req.url);
    const months = await listClosedMonths(db);
    const monthParam = url.searchParams.get("month");
    const yearParam = url.searchParams.get("year");
    const month = monthParam ? monthSchema.parse(monthParam) : (months[months.length - 1] ?? null);
    const slips = month ? await getClosedSlips(db, month) : [];
    const yearSummary = yearParam ? await getYearSummary(db, Number(yearParam)) : null;
    return Response.json({ months, month, slips, yearSummary });
  } catch (e) { return errorResponse(e); }
}
