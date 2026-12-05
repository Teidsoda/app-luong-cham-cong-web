import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse, ApiError } from "@/lib/errors";
import { parseBccWorkbook } from "@/server/import/parse-bcc";
import { buildImportPreview } from "@/server/import/bcc";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const month = new URL(req.url).searchParams.get("month");
    if (!month || !/^\d{4}-\d{2}$/.test(month)) throw new ApiError(422, "BAD_MONTH", "Thiếu tháng import dạng YYYY-MM");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new ApiError(422, "NO_FILE", "Chưa chọn file Excel");
    const buffer = Buffer.from(await file.arrayBuffer());
    const parsed = await parseBccWorkbook(buffer);
    const preview = await buildImportPreview(db, month, parsed);
    return Response.json({ preview });
  } catch (e) { return errorResponse(e); }
}
