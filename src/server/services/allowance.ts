import { and, asc, eq, isNull } from "drizzle-orm";
import type { DB } from "@/lib/db";
import {
  allowanceItems, allowanceAssignments, allowanceAmounts, employees,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";

/**
 * Phu cap DNME (CHI-TIET-TAB-PHU-CAP da khoa): 4 khoan chinh thuc.
 * Co che: gan (assignment) theo khoang thang hieu luc + muc tien THANG theo hieu luc
 * (muc rieng cua nguoi de len muc chung). Tab Tinh luong tu chia theo ngay cong.
 */

export async function listAllowanceItems(db: DB) {
  return db.select().from(allowanceItems).orderBy(asc(allowanceItems.sortOrder));
}

function covers(fromMonth: string, toMonth: string | null, month: string): boolean {
  return fromMonth <= month && (toMonth === null || toMonth >= month);
}

function rangesOverlap(aFrom: string, aTo: string | null, bFrom: string, bTo: string | null): boolean {
  const aEnd = aTo ?? "9999-12";
  const bEnd = bTo ?? "9999-12";
  return aFrom <= bEnd && bFrom <= aEnd;
}

export interface ResolvedAllowance {
  itemId: string; code: string; name: string;
  taxable: boolean; inInsuranceBase: boolean; mealCapApplies: boolean;
  assigned: boolean;
  monthlyAmount: number | null; // null = da gan nhung chua nhap muc (loi dau vao o Tinh luong)
}

/** Giai quyet phu cap cua 1 nguoi trong 1 thang: gan? muc rieng ?? muc chung ?? null. */
export async function resolveAllowances(db: DB, employeeId: string, month: string): Promise<ResolvedAllowance[]> {
  const items = await listAllowanceItems(db);
  const assigns = await db.select().from(allowanceAssignments)
    .where(eq(allowanceAssignments.employeeId, employeeId));
  const amounts = await db.select().from(allowanceAmounts);
  return items.map((item) => {
    const assigned = assigns.some((a) => a.itemId === item.id && covers(a.fromMonth, a.toMonth, month));
    let monthlyAmount: number | null = null;
    if (assigned) {
      const own = amounts
        .filter((a) => a.itemId === item.id && a.employeeId === employeeId && covers(a.fromMonth, a.toMonth, month))
        .sort((x, y) => y.fromMonth.localeCompare(x.fromMonth))[0];
      const common = amounts
        .filter((a) => a.itemId === item.id && a.employeeId === null && covers(a.fromMonth, a.toMonth, month))
        .sort((x, y) => y.fromMonth.localeCompare(x.fromMonth))[0];
      monthlyAmount = own?.amount ?? common?.amount ?? null;
    }
    return {
      itemId: item.id, code: item.code, name: item.name,
      taxable: item.taxable === 1, inInsuranceBase: item.inInsuranceBase === 1,
      mealCapApplies: item.mealCapApplies === 1,
      assigned, monthlyAmount,
    };
  });
}

/** Grid cho tab Phu cap: moi nguoi x moi khoan trong thang. */
export async function getAllowanceGrid(db: DB, month: string) {
  const items = await listAllowanceItems(db);
  const monthEnd = `${month}-31`;
  const monthStart = `${month}-01`;
  const emps = (await db.select().from(employees).orderBy(asc(employees.code)))
    .filter((e) => !e.deletedAt && e.startDate <= monthEnd && (!e.endDate || e.endDate >= monthStart));
  const rows = [];
  for (const emp of emps) {
    rows.push({ employee: emp, allowances: await resolveAllowances(db, emp.id, month) });
  }
  const common: Record<string, number | null> = {};
  const amounts = await db.select().from(allowanceAmounts);
  for (const item of items) {
    const c = amounts
      .filter((a) => a.itemId === item.id && a.employeeId === null && covers(a.fromMonth, a.toMonth, month))
      .sort((x, y) => y.fromMonth.localeCompare(x.fromMonth))[0];
    common[item.id] = c?.amount ?? null;
  }
  return { items, rows, common };
}

/** Bat/tat gan mot khoan cho mot nguoi tu mot thang (hieu luc theo khoang). */
export async function setAssignment(db: DB, actor: Actor, input: {
  itemId: string; employeeId: string; fromMonth: string; assigned: boolean;
}) {
  assertWritable(actor);
  const existing = await db.select().from(allowanceAssignments)
    .where(and(eq(allowanceAssignments.itemId, input.itemId), eq(allowanceAssignments.employeeId, input.employeeId)));
  if (input.assigned) {
    if (existing.some((a) => covers(a.fromMonth, a.toMonth, input.fromMonth))) return { ok: true };
    const overlap = existing.find((a) => rangesOverlap(a.fromMonth, a.toMonth, input.fromMonth, null));
    if (overlap) throw new ApiError(422, "OVERLAP", "Khoảng gán phụ cấp bị chồng lấn với khoảng đã có");
    await db.insert(allowanceAssignments).values({
      itemId: input.itemId, employeeId: input.employeeId, fromMonth: input.fromMonth, toMonth: null,
    });
  } else {
    // Ngung gan tu fromMonth: dong khoang dang mo tai fromMonth - 1; neu khoang bat dau dung fromMonth thi xoa
    for (const a of existing) {
      if (a.fromMonth === input.fromMonth && (a.toMonth === null || a.toMonth >= input.fromMonth)) {
        await db.delete(allowanceAssignments).where(eq(allowanceAssignments.id, a.id));
      } else if (a.fromMonth < input.fromMonth && (a.toMonth === null || a.toMonth >= input.fromMonth)) {
        const prevMonth = monthMinusOne(input.fromMonth);
        await db.update(allowanceAssignments).set({ toMonth: prevMonth }).where(eq(allowanceAssignments.id, a.id));
      }
    }
  }
  await writeAudit(db, actor, "ALLOWANCE_ASSIGN", "allowance", input.employeeId, null, {
    itemId: input.itemId, fromMonth: input.fromMonth, assigned: input.assigned,
  });
  return { ok: true };
}

function monthMinusOne(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Dat muc tien THANG cho mot khoan (employeeId = null la muc chung), hieu luc tu fromMonth. */
export async function setAmount(db: DB, actor: Actor, input: {
  itemId: string; employeeId: string | null; amount: number; fromMonth: string; toMonth?: string | null;
}) {
  assertWritable(actor);
  if (!Number.isInteger(input.amount) || input.amount < 0) {
    throw new ApiError(422, "INVALID_AMOUNT", "Số tiền phụ cấp phải là số nguyên đồng ≥ 0");
  }
  const scope = await db.select().from(allowanceAmounts).where(and(
    eq(allowanceAmounts.itemId, input.itemId),
    input.employeeId === null ? isNull(allowanceAmounts.employeeId) : eq(allowanceAmounts.employeeId, input.employeeId),
  ));
  const sameStart = scope.find((a) => a.fromMonth === input.fromMonth);
  if (sameStart) {
    await db.update(allowanceAmounts)
      .set({ amount: input.amount, toMonth: input.toMonth ?? null })
      .where(eq(allowanceAmounts.id, sameStart.id));
  } else {
    // Chong muc moi len muc cu: dong khoang dang phu dung thang bat dau cua muc moi
    // tai thang truoc do (co che hieu luc theo thang nhu lich su muc tien o ho so).
    const covering = scope.find((a) => a.fromMonth < input.fromMonth && (a.toMonth === null || a.toMonth >= input.fromMonth));
    if (covering) {
      const prev = monthMinusOne(input.fromMonth);
      if (prev < covering.fromMonth) {
        await db.delete(allowanceAmounts).where(eq(allowanceAmounts.id, covering.id));
      } else {
        await db.update(allowanceAmounts).set({ toMonth: prev }).where(eq(allowanceAmounts.id, covering.id));
      }
    }
    if (input.toMonth) {
      const clash = scope.find((a) => a.id !== covering?.id
        && rangesOverlap(a.fromMonth, a.toMonth, input.fromMonth, input.toMonth ?? null));
      if (clash) throw new ApiError(422, "OVERLAP", "Khoảng hiệu lực mức phụ cấp bị chồng lấn với khoảng đã có");
    }
    await db.insert(allowanceAmounts).values({
      itemId: input.itemId, employeeId: input.employeeId,
      amount: input.amount, fromMonth: input.fromMonth, toMonth: input.toMonth ?? null,
    });
  }
  await writeAudit(db, actor, "ALLOWANCE_AMOUNT", "allowance", input.employeeId, null, {
    itemId: input.itemId, amount: input.amount, fromMonth: input.fromMonth, toMonth: input.toMonth ?? null,
  });
  return { ok: true };
}

/** Cap nhat 2 co cua mot khoan phu cap (chiu thue / vao can cu bao hiem). */
export async function updateItemFlags(db: DB, actor: Actor, input: {
  itemId: string; taxable: boolean; inInsuranceBase: boolean;
}) {
  assertWritable(actor);
  await db.update(allowanceItems).set({
    taxable: input.taxable ? 1 : 0, inInsuranceBase: input.inInsuranceBase ? 1 : 0,
  }).where(eq(allowanceItems.id, input.itemId));
  await writeAudit(db, actor, "ALLOWANCE_FLAGS", "allowance", input.itemId, null, {
    taxable: input.taxable, inInsuranceBase: input.inInsuranceBase,
  });
  return { ok: true };
}
