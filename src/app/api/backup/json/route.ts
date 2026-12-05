import { NextResponse } from "next/server";
import { ensureDbReady, getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { ApiError, errorResponse } from "@/lib/errors";
import { exportBackupJson, restoreBackupJson } from "@/server/services/backup";

// Xuat / khoi phuc JSON trong app — chi Quan tri (SPEC-WEB Muc 5: duong khoi
// phuc phu; sao luu chinh la sao luu tu dong o tang van hanh may chu).

export async function GET() {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const file = await exportBackupJson(await getDb(), actor);
    return new NextResponse(JSON.stringify(file, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="sao-luu-du-phong-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await requireAdmin();
    await ensureDbReady();
    const form = await req.formData();
    if (form.get("confirm") !== "true") {
      throw new ApiError(422, "CONFIRM_REQUIRED", "Phải xác nhận mới khôi phục được");
    }
    const f = form.get("file");
    if (!(f instanceof File)) {
      throw new ApiError(422, "FILE_REQUIRED", "Chưa chọn file dự phòng JSON");
    }
    let parsed: Parameters<typeof restoreBackupJson>[2];
    try {
      parsed = JSON.parse(await f.text()) as Parameters<typeof restoreBackupJson>[2];
    } catch {
      throw new ApiError(422, "INVALID_BACKUP", "File không phải JSON hợp lệ");
    }
    const result = await restoreBackupJson(await getDb(), actor, parsed);
    return NextResponse.json({ ok: true, tables: result.tables });
  } catch (e) {
    return errorResponse(e);
  }
}
