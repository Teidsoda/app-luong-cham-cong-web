import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { buildYearExcel } from "@/server/services/payslip";

export async function GET(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const year = Number(new URL(req.url).searchParams.get("year") ?? "0");
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return Response.json({ code: "INVALID_YEAR", message: "Năm không hợp lệ" }, { status: 422 });
    }
    const buf = await buildYearExcel(db, actor, year);
    return new Response(new Uint8Array(buf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="tong-hop-nam-${year}.xlsx"`,
      },
    });
  } catch (e) { return errorResponse(e); }
}
