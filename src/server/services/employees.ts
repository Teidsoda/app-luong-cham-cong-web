import { and, asc, desc, eq, isNull, lte } from "drizzle-orm";
import { assertWritable } from "@/server/write-gate";
import type { DB } from "@/lib/db";
import {
  employees, employeeMoneyHistory, employeeCodeCounter, dependents,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { formatEmployeeCode } from "@/lib/employee-code";
import { maskCccd, currentMonth } from "@/lib/labels";

type MoneyField = "monthly_salary" | "daily_rate" | "insurance_base";
type EmployeeRow = typeof employees.$inferSelect;

/** Muc tien dang hieu luc tai 1 thang: dong lich su muon nhat co effectiveMonth <= thang. */
export async function getMoneyAt(db: DB, employeeId: string, month: string) {
  const rows = await db.select().from(employeeMoneyHistory)
    .where(and(eq(employeeMoneyHistory.employeeId, employeeId), lte(employeeMoneyHistory.effectiveMonth, month)))
    .orderBy(desc(employeeMoneyHistory.effectiveMonth), desc(employeeMoneyHistory.createdAt));
  // Dong muon nhat cua tung field quyet dinh gia tri (ke ca khi newValue = null)
  const result: Record<MoneyField, number | null> = {
    monthly_salary: null, daily_rate: null, insurance_base: null,
  };
  for (const f of ["monthly_salary", "daily_rate", "insurance_base"] as MoneyField[]) {
    const first = rows.find((r) => r.field === f);
    result[f] = first ? first.newValue : null;
  }
  return result;
}

export async function dependentCount(db: DB, employeeId: string): Promise<number> {
  const rows = await db.select({ id: dependents.id }).from(dependents)
    .where(eq(dependents.employeeId, employeeId));
  return rows.length;
}

export async function toEmployeeView(db: DB, e: EmployeeRow, month: string) {
  const money = await getMoneyAt(db, e.id, month);
  return {
    id: e.id, code: e.code, fullName: e.fullName, laborType: e.laborType,
    position: e.position, payType: e.payType, birthDate: e.birthDate,
    phone: e.phone, address: e.address, bankName: e.bankName, bankAccount: e.bankAccount,
    cccdMasked: maskCccd(e.cccd), hasCccd: !!e.cccd,
    startDate: e.startDate, endDate: e.endDate, status: e.status, notes: e.notes,
    monthlySalary: money.monthly_salary, dailyRate: money.daily_rate,
    insuranceBase: money.insurance_base, moneyMonth: month,
    dependentCount: await dependentCount(db, e.id),
    createdAt: e.createdAt, updatedAt: e.updatedAt,
  };
}

export async function listEmployees(db: DB, opts: { status?: string; month?: string; q?: string }) {
  const month = opts.month ?? currentMonth();
  let rows = await db.select().from(employees)
    .where(isNull(employees.deletedAt)).orderBy(asc(employees.code));
  if (opts.status === "dang_lam") rows = rows.filter((r) => r.status === "dang_lam");
  if (opts.status === "da_nghi") rows = rows.filter((r) => r.status === "da_nghi");
  if (opts.q) {
    const q = opts.q.trim().toLowerCase();
    rows = rows.filter((r) => r.fullName.toLowerCase().includes(q) || r.code.toLowerCase().includes(q));
  }
  const views = [];
  for (const r of rows) views.push(await toEmployeeView(db, r, month));
  return views;
}

function collectWarnings(input: {
  laborType: string; insuranceBase?: number | null;
}, duplicateName: boolean): string[] {
  const warnings: string[] = [];
  if (input.laborType !== "thoi_vu" && (input.insuranceBase === null || input.insuranceBase === undefined)) {
    warnings.push("Nhân viên chính thức/văn phòng chưa có căn cứ đóng bảo hiểm — vẫn lưu được, nhưng sẽ bị chặn ở bước kiểm tra đầu vào của Tính lương.");
  }
  if (duplicateName) warnings.push("Trùng họ tên với một nhân viên đang làm khác.");
  return warnings;
}

export async function createEmployee(db: DB, actor: Actor, input: {
  fullName: string; laborType: "van_phong" | "chinh_thuc" | "thoi_vu";
  position: "giam_doc" | "truong_phong" | "ky_su" | "doi_truong" | "cong_nhan";
  payType: "luong_thang" | "cong_nhat";
  birthDate?: string | null; phone?: string | null; address?: string | null;
  bankName?: string | null; bankAccount?: string | null; cccd?: string | null;
  startDate: string; notes?: string | null;
  monthlySalary?: number | null; dailyRate?: number | null; insuranceBase?: number | null;
  moneyEffectiveMonth: string; confirmWarnings?: boolean;
}) {
  assertWritable(actor);
  if (input.laborType === "thoi_vu" && input.insuranceBase != null) {
    throw new ApiError(422, "SEASONAL_NO_INSURANCE", "Thợ thời vụ không đóng bảo hiểm — căn cứ đóng bảo hiểm phải để trống", "insuranceBase");
  }
  if (input.payType === "luong_thang" && input.monthlySalary == null) {
    throw new ApiError(422, "MISSING_SALARY", "Người lương tháng phải có lương tháng", "monthlySalary");
  }
  if (input.payType === "cong_nhat" && input.dailyRate == null) {
    throw new ApiError(422, "MISSING_DAILY_RATE", "Người công nhật phải có đơn giá ngày công", "dailyRate");
  }
  const allActive = await db.select().from(employees).where(and(
    eq(employees.status, "dang_lam"), isNull(employees.deletedAt),
  ));
  const isDup = allActive.some(
    (a) => a.fullName.trim().toLowerCase() === input.fullName.trim().toLowerCase(),
  );
  const warnings = collectWarnings(input, isDup);
  if (warnings.length > 0 && !input.confirmWarnings) {
    throw new ApiError(422, "WARNING_CONFIRM_REQUIRED", "Có cảnh báo cần xác nhận trước khi lưu", undefined, warnings);
  }
  // Cap ma: bo dem chi tang, khong tai su dung
  const [counter] = await db.select().from(employeeCodeCounter).where(eq(employeeCodeCounter.id, 1));
  const seq = counter.nextSeq;
  await db.update(employeeCodeCounter).set({ nextSeq: seq + 1 }).where(eq(employeeCodeCounter.id, 1));
  const code = formatEmployeeCode(seq);
  const [row] = await db.insert(employees).values({
    code, fullName: input.fullName, laborType: input.laborType, position: input.position,
    payType: input.payType, birthDate: input.birthDate ?? null, phone: input.phone ?? null,
    address: input.address ?? null, bankName: input.bankName ?? null,
    bankAccount: input.bankAccount ?? null, cccd: input.cccd ?? null,
    startDate: input.startDate, notes: input.notes ?? null,
  }).returning();
  const moneyRows: (typeof employeeMoneyHistory.$inferInsert)[] = [];
  if (input.monthlySalary != null) moneyRows.push({ employeeId: row.id, field: "monthly_salary", oldValue: null, newValue: input.monthlySalary, effectiveMonth: input.moneyEffectiveMonth, changedBy: actor.username });
  if (input.dailyRate != null) moneyRows.push({ employeeId: row.id, field: "daily_rate", oldValue: null, newValue: input.dailyRate, effectiveMonth: input.moneyEffectiveMonth, changedBy: actor.username });
  if (input.insuranceBase != null && input.laborType !== "thoi_vu") moneyRows.push({ employeeId: row.id, field: "insurance_base", oldValue: null, newValue: input.insuranceBase, effectiveMonth: input.moneyEffectiveMonth, changedBy: actor.username });
  if (moneyRows.length > 0) await db.insert(employeeMoneyHistory).values(moneyRows);
  await writeAudit(db, actor, "EMPLOYEE_CREATE", "employee", row.id, `${row.code} · ${row.fullName}`, {
    laborType: row.laborType, position: row.position, payType: row.payType,
    cccd: row.cccd ? "đã lưu (che)" : null, warnings,
  });
  return toEmployeeView(db, row, currentMonth());
}

const EDITABLE = ["fullName", "laborType", "position", "payType", "birthDate", "phone",
  "address", "bankName", "bankAccount", "cccd", "startDate", "notes"] as const;

export async function updateEmployee(db: DB, actor: Actor, id: string, input: Record<string, unknown> & { confirmWarnings?: boolean }) {
  assertWritable(actor);
  const [e] = await db.select().from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt))).limit(1);
  if (!e) throw new ApiError(404, "NOT_FOUND", "Không thấy hồ sơ nhân viên");
  const patch: Partial<typeof employees.$inferInsert> = { updatedAt: new Date().toISOString() };
  const changes: Record<string, unknown> = {};
  for (const f of EDITABLE) {
    if (input[f] !== undefined) {
      const from = (e as unknown as Record<string, unknown>)[f];
      const to = input[f] as string | null;
      if (from !== to) {
        (patch as Record<string, unknown>)[f] = to;
        changes[f] = f === "cccd" ? { from: from ? "(đã lưu, che)" : null, to: to ? "(đã lưu, che)" : null } : { from, to };
      }
    }
  }
  const newLaborType = (patch.laborType as string | undefined) ?? e.laborType;
  if (newLaborType === "thoi_vu" && e.laborType !== "thoi_vu") {
    // Chuyen sang thoi vu: xoa can cu BH tu thang hien tai bang dong lich su null
    const money = await getMoneyAt(db, id, currentMonth());
    if (money.insurance_base !== null) {
      await db.insert(employeeMoneyHistory).values({
        employeeId: id, field: "insurance_base", oldValue: money.insurance_base,
        newValue: null, effectiveMonth: currentMonth(), changedBy: actor.username,
      });
      changes.insuranceBase = { from: money.insurance_base, to: null, reason: "Chuyển sang thợ thời vụ" };
    }
  }
  if (Object.keys(changes).length === 0) return toEmployeeView(db, e, currentMonth());
  const [row] = await db.update(employees).set(patch).where(eq(employees.id, id)).returning();
  await writeAudit(db, actor, "EMPLOYEE_UPDATE", "employee", row.id, `${row.code} · ${row.fullName}`, changes);
  return toEmployeeView(db, row, currentMonth());
}

export async function changeMoney(db: DB, actor: Actor, id: string, input: {
  field: MoneyField; newValue: number | null; effectiveMonth: string;
}) {
  assertWritable(actor);
  const [e] = await db.select().from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt))).limit(1);
  if (!e) throw new ApiError(404, "NOT_FOUND", "Không thấy hồ sơ nhân viên");
  if (input.field === "insurance_base" && e.laborType === "thoi_vu" && input.newValue !== null) {
    throw new ApiError(422, "SEASONAL_NO_INSURANCE", "Thợ thời vụ không đóng bảo hiểm — không đặt được căn cứ đóng bảo hiểm", "insuranceBase");
  }
  const current = await getMoneyAt(db, id, input.effectiveMonth);
  const [dupRow] = await db.select().from(employeeMoneyHistory).where(and(
    eq(employeeMoneyHistory.employeeId, id), eq(employeeMoneyHistory.field, input.field),
    eq(employeeMoneyHistory.effectiveMonth, input.effectiveMonth),
  )).limit(1);
  if (dupRow) {
    throw new ApiError(409, "EFFECTIVE_MONTH_EXISTS", `Đã có dòng ${input.field} hiệu lực ${input.effectiveMonth} — chọn tháng hiệu lực khác hoặc sửa ở lát sau theo phân xử`, "effectiveMonth");
  }
  const [row] = await db.insert(employeeMoneyHistory).values({
    employeeId: id, field: input.field, oldValue: current[input.field],
    newValue: input.newValue, effectiveMonth: input.effectiveMonth, changedBy: actor.username,
  }).returning();
  await writeAudit(db, actor, "EMPLOYEE_MONEY_CHANGE", "employee", e.id, `${e.code} · ${e.fullName}`, {
    field: input.field, from: current[input.field], to: input.newValue, effectiveMonth: input.effectiveMonth,
  });
  return row;
}

export async function listMoneyHistory(db: DB, employeeId: string) {
  return db.select().from(employeeMoneyHistory)
    .where(eq(employeeMoneyHistory.employeeId, employeeId))
    .orderBy(desc(employeeMoneyHistory.effectiveMonth), desc(employeeMoneyHistory.createdAt));
}

export async function changeStatus(db: DB, actor: Actor, id: string, input: {
  status: "dang_lam" | "da_nghi"; endDate?: string | null;
}) {
  assertWritable(actor);
  const [e] = await db.select().from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt))).limit(1);
  if (!e) throw new ApiError(404, "NOT_FOUND", "Không thấy hồ sơ nhân viên");
  if (input.status === "da_nghi" && !input.endDate) {
    throw new ApiError(422, "MISSING_END_DATE", "Đã nghỉ phải có ngày nghỉ việc", "endDate");
  }
  const [row] = await db.update(employees).set({
    status: input.status,
    endDate: input.status === "da_nghi" ? input.endDate : null,
    updatedAt: new Date().toISOString(),
  }).where(eq(employees.id, id)).returning();
  await writeAudit(db, actor, "EMPLOYEE_STATUS_CHANGE", "employee", row.id, `${row.code} · ${row.fullName}`, {
    from: e.status, to: input.status, endDate: row.endDate,
  });
  return toEmployeeView(db, row, currentMonth());
}

/** Xem CCCD day du: bat buoc ghi nhat ky (yeu cau cung). */
export async function revealCccd(db: DB, actor: Actor, id: string) {
  const [e] = await db.select().from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt))).limit(1);
  if (!e) throw new ApiError(404, "NOT_FOUND", "Không thấy hồ sơ nhân viên");
  await writeAudit(db, actor, "EMPLOYEE_VIEW_CCCD", "employee", e.id, `${e.code} · ${e.fullName}`, {
    note: "Xem số CCCD đầy đủ",
  });
  return { cccd: e.cccd };
}

export async function listDependents(db: DB, employeeId: string) {
  return db.select().from(dependents).where(eq(dependents.employeeId, employeeId))
    .orderBy(asc(dependents.createdAt));
}

export async function addDependent(db: DB, actor: Actor, employeeId: string, input: {
  fullName: string; relation: string; birthYear?: number | null; notes?: string | null;
}) {
  assertWritable(actor);
  const [e] = await db.select().from(employees)
    .where(and(eq(employees.id, employeeId), isNull(employees.deletedAt))).limit(1);
  if (!e) throw new ApiError(404, "NOT_FOUND", "Không thấy hồ sơ nhân viên");
  const [row] = await db.insert(dependents).values({ employeeId, ...input }).returning();
  await writeAudit(db, actor, "DEPENDENT_ADD", "employee", e.id, `${e.code} · ${e.fullName}`, {
    dependent: input.fullName, relation: input.relation,
  });
  return row;
}

export async function updateDependent(db: DB, actor: Actor, employeeId: string, depId: string, input: {
  fullName: string; relation: string; birthYear?: number | null; notes?: string | null;
}) {
  assertWritable(actor);
  const [dep] = await db.select().from(dependents).where(and(
    eq(dependents.id, depId), eq(dependents.employeeId, employeeId),
  )).limit(1);
  if (!dep) throw new ApiError(404, "NOT_FOUND", "Không thấy người phụ thuộc");
  const [row] = await db.update(dependents).set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(dependents.id, depId)).returning();
  await writeAudit(db, actor, "DEPENDENT_UPDATE", "employee", employeeId, null, {
    dependentId: depId, from: dep.fullName, to: input.fullName,
  });
  return row;
}

export async function removeDependent(db: DB, actor: Actor, employeeId: string, depId: string) {
  assertWritable(actor);
  const [dep] = await db.select().from(dependents).where(and(
    eq(dependents.id, depId), eq(dependents.employeeId, employeeId),
  )).limit(1);
  if (!dep) throw new ApiError(404, "NOT_FOUND", "Không thấy người phụ thuộc");
  await db.delete(dependents).where(eq(dependents.id, depId));
  await writeAudit(db, actor, "DEPENDENT_REMOVE", "employee", employeeId, null, {
    dependentId: depId, dependent: dep.fullName,
  });
  return { ok: true };
}

export async function getEmployeeOrThrow(db: DB, id: string) {
  const [e] = await db.select().from(employees)
    .where(and(eq(employees.id, id), isNull(employees.deletedAt))).limit(1);
  if (!e) throw new ApiError(404, "NOT_FOUND", "Không thấy hồ sơ nhân viên");
  return e;
}
