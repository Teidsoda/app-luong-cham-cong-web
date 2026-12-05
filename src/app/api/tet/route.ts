import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import {
  tetRoundSchema, tetItemSchema, tetItemPaidSchema, tetItemDeleteSchema, tetViewSchema,
} from "@/lib/schemas";
import {
  listTetRounds, createTetRound, setTetItem, setTetItemPaid, deleteTetItem, viewTetSlip,
} from "@/server/services/tet";

export async function GET() {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    return Response.json({ rounds: await listTetRounds(db) });
  } catch (e) { return errorResponse(e); }
}

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const body = await req.json() as { action?: string };
    if (body.action === "create_round") return Response.json(await createTetRound(db, actor, tetRoundSchema.parse(body)), { status: 201 });
    if (body.action === "set_item") return Response.json(await setTetItem(db, actor, tetItemSchema.parse(body)));
    if (body.action === "set_paid") return Response.json(await setTetItemPaid(db, actor, tetItemPaidSchema.parse(body)));
    if (body.action === "delete_item") return Response.json(await deleteTetItem(db, actor, tetItemDeleteSchema.parse(body).itemId));
    if (body.action === "view") return Response.json(await viewTetSlip(db, actor, tetViewSchema.parse(body).itemId));
    return Response.json({ code: "BAD_ACTION", message: "action không hợp lệ" }, { status: 422 });
  } catch (e) { return errorResponse(e); }
}
