import { ensureDbReady, getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { errorResponse, ApiError } from "@/lib/errors";
import { parseBody } from "@/lib/api-helpers";
import { employeeUpdateSchema } from "@/lib/schemas";
import { getEmployeeOrThrow, toEmployeeView, updateEmployee, listDependents, listMoneyHistory } from "@/server/services/employees";
import { currentMonth } from "@/lib/labels";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    const url = new URL(req.url);
    const month = url.searchParams.get("month") ?? currentMonth();
    const e = await getEmployeeOrThrow(db, id);
    const view = await toEmployeeView(db, e, month);
    return Response.json({
      employee: view,
      dependents: await listDependents(db, id),
      moneyHistory: await listMoneyHistory(db, id),
    });
  } catch (e) { return errorResponse(e); }
}
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireUser();
    await ensureDbReady();
    const db = await getDb();
    const { id } = await params;
    const input = await parseBody(req, employeeUpdateSchema);
    const emp = await updateEmployee(db, actor, id, input as Record<string, unknown>);
    return Response.json({ employee: emp });
  } catch (e) { return errorResponse(e); }
}
// Khong co DELETE: luat khoa — khong xoa cung ho so nhan vien bao gio.
export async function DELETE() {
  return errorResponse(new ApiError(405, "HARD_DELETE_FORBIDDEN",
    "Không xóa cứng hồ sơ nhân viên — chuyển trạng thái «Đã nghỉ» thay thế"));
}
