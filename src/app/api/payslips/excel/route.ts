import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { monthSchema } from "@/lib/schemas";
import { buildPeriodExcel } from "@/server/services/payslip";

export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const month = monthSchema.parse(new URL(req.url).searchParams.get("month") ?? "");
    const buf = await buildPeriodExcel(db, actor, month);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="bang-luong-${month}.xlsx"`,
      },
    });
  } catch (e) { return errorResponse(e); }
}
