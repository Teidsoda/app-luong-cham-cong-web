import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { errorResponse } from "@/lib/errors";
import { listBackupRecords } from "@/server/services/backup";

// So sao luu / khoi phuc trong app — chi Quan tri. Ban web khong con file du
// lieu tren may nguoi dung nen khong con duong tai/thay file .db; xuat va
// khoi phuc JSON o route /api/backup/json, sao luu tu dong hang ngay la viec
// o tang van hanh may chu (SPEC-WEB Muc 5).

export async function POST() {
  try {
    await requireAdmin();
    await ensureDbReady();
    const db = await getDb();
    return Response.json({ records: await listBackupRecords(db) });
  } catch (e) { return errorResponse(e); }
}
