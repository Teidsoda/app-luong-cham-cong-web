import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { monthSchema } from "@/lib/schemas";
import { getAllowanceGrid } from "@/server/services/allowance";

export async function GET(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const month = monthSchema.parse(new URL(req.url).searchParams.get("month") ?? "");
    return Response.json(await getAllowanceGrid(db, month));
  } catch (e) { return errorResponse(e); }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { allowanceAssignmentSchema, allowanceAmountSchema, allowanceFlagsSchema } = await import("@/lib/schemas");
    const body = await req.json() as { action?: string };
    if (body.action === "assignment") {
      const { setAssignment } = await import("@/server/services/allowance");
      return Response.json(await setAssignment(db, actor, allowanceAssignmentSchema.parse(body)));
    }
    if (body.action === "amount") {
      const { setAmount } = await import("@/server/services/allowance");
      return Response.json(await setAmount(db, actor, allowanceAmountSchema.parse(body)));
    }
    if (body.action === "flags") {
      const { updateItemFlags } = await import("@/server/services/allowance");
      return Response.json(await updateItemFlags(db, actor, allowanceFlagsSchema.parse(body)));
    }
    return Response.json({ code: "BAD_ACTION", message: "action không hợp lệ" }, { status: 422 });
  } catch (e) { return errorResponse(e); }
}
