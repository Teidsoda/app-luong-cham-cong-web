import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { clearMonth } from "@/server/services/attendance";
import { z } from "zod";
import { monthSchema } from "@/lib/schemas";
import { parseBody } from "@/lib/api-helpers";

const schema = z.object({ month: monthSchema, employeeId: z.string().min(1).optional() });

export async function POST(req: Request) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const input = await parseBody(req, schema);
    return Response.json(await clearMonth(db, actor, input));
  } catch (e) { return errorResponse(e); }
}
