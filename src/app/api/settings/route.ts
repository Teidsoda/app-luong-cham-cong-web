import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin, requireUser } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { getOrgName, setOrgName } from "@/server/services/settings";

/**
 * Cai dat chung cua he thong (Thay doi kien truc so 2): ban web khong con
 * cau hinh cua tung may — chi con «ten don vi» luu trong co so du lieu.
 * Vai tro may va cai dat dong bo S3 da go cung ban desktop.
 */
export async function GET() {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    return Response.json({ orgName: await getOrgName(db) });
  } catch (e) { return errorResponse(e); }
}

export async function PUT(req: Request) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    const body = (await req.json()) as Record<string, unknown>;
    if (typeof body.orgName === "string") {
      return Response.json(await setOrgName(db, actor, body.orgName));
    }
    return Response.json({ orgName: await getOrgName(db) });
  } catch (e) { return errorResponse(e); }
}
