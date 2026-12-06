import { and, asc, desc, eq } from "drizzle-orm";
import { assertWritable } from "@/server/write-gate";
import type { DB } from "@/lib/db";
import {
  attendanceEntries, attendanceImports, attendanceMonths, auditLogs, employees, holidays,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { getCalcSettings } from "@/server/services/calc-settings";

// ---------- Tien ich lich ----------
const pad = (n: number) => String(n).padStart(2, "0");
export const monthOf = (dayISO: string) => dayISO.slice(0, 7);

export function daysOfMonth(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: last }, (_, i) => `${month}-${pad(i + 1)}`);
}
export const isSunday = (dayISO: string) => new Date(`${dayISO}T00:00:00Z`).getUTCDay() === 0;

export type DayKind = "le" | "chu_nhat" | "thuong";
/** restDow: ngay nghi tuan tu Cai dat (0 = Chu nhat, mac dinh). */
export function dayKind(dayISO: string, holidaySet: Set<string>, restDow = 0): DayKind {
  if (holidaySet.has(dayISO)) return "le";
  if (new Date(`${dayISO}T00:00:00Z`).getUTCDay() === restDow) return "chu_nhat";
  return "thuong";
}

export async function holidaySetOfYear(db: DB, year: number): Promise<Set<string>> {
  const rows = await db.select().from(holidays).where(eq(holidays.year, year));
  return new Set(rows.map((r) => r.day));
}

// ---------- Khoa ky ----------
export async function getMonthState(db: DB, month: string) {
  const [row] = await db.select().from(attendanceMonths).where(eq(attendanceMonths.month, month)).limit(1);
  return { month, locked: row?.locked ?? false, lockedAt: row?.lockedAt ?? null, lockedBy: row?.lockedBy ?? null };
}

export async function assertMonthUnlocked(db: DB, month: string): Promise<void> {
  const st = await getMonthState(db, month);
  if (st.locked) {
    throw new ApiError(423, "PERIOD_LOCKED",
      `Bảng công tháng ${month} đã khóa theo kỳ lương — hủy chốt kỳ ở tab Tính lương mới sửa được`);
  }
}

export async function setMonthLocked(db: DB, actor: Actor, month: string, locked: boolean) {
  assertWritable(actor);
  const now = new Date().toISOString();
  const [existing] = await db.select().from(attendanceMonths).where(eq(attendanceMonths.month, month)).limit(1);
  if (existing) {
    await db.update(attendanceMonths)
      .set({ locked, lockedAt: locked ? now : null, lockedBy: locked ? actor.username : null, updatedAt: now })
      .where(eq(attendanceMonths.id, existing.id));
  } else {
    await db.insert(attendanceMonths).values({
      month, locked, lockedAt: locked ? now : null, lockedBy: locked ? actor.username : null,
    });
  }
  await writeAudit(db, actor, locked ? "ATTENDANCE_LOCK" : "ATTENDANCE_UNLOCK", "attendance_month", null,
    `Bảng công ${month}`, { month, locked });
  return getMonthState(db, month);
}

// ---------- Han muc phep + phan bo ngay 0 (quy luat anh Dat chot) ----------
type EmpRow = typeof employees.$inferSelect;

/** Han muc phep cua 1 nguoi trong 1 nam: tham so Che do, vao lam giua nam tinh ti le moi thang lam viec = 1 ngay (thang vao lam tinh tron). */
export async function leaveQuotaOfYear(db: DB, emp: EmpRow, year: number): Promise<number> {
  const settings = await getCalcSettings(db);
  const base = settings.annualLeaveDays;
  const start = emp.startDate > `${year}-01-01` ? emp.startDate : `${year}-01-01`;
  const end = emp.endDate && emp.endDate < `${year}-12-31` ? emp.endDate : `${year}-12-31`;
  if (end < start) return 0;
  const monthsTouched = (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12
    + (Number(end.slice(5, 7)) - Number(start.slice(5, 7))) + 1;
  return Math.min(base, Math.floor((monthsTouched * base) / 12));
}

export interface LeaveMonth { zeroDays: number; paidLeaveDays: number; unpaidDays: number }
export interface LeaveAllocation {
  quota: number;
  byMonth: Record<string, LeaveMonth>;
  totalPaid: number;
  totalUnpaid: number;
}

/** Ngay 0 trong nam an vao han muc phep THEO THU TU THOI GIAN, cong don tu dau nam. */
export async function computeLeaveAllocation(db: DB, emp: EmpRow, year: number): Promise<LeaveAllocation> {
  const quota = await leaveQuotaOfYear(db, emp, year);
  const holidaySet = await holidaySetOfYear(db, year);
  const settings = await getCalcSettings(db);
  const rows = await db.select().from(attendanceEntries)
    .where(and(eq(attendanceEntries.employeeId, emp.id)))
    .orderBy(asc(attendanceEntries.day));
  const byMonth: Record<string, LeaveMonth> = {};
  let totalPaid = 0;
  let totalUnpaid = 0;
  // Delta DK-1-D1 (phan quyet QC QC-PHAN-QUYET-GOI-DK1): nguoi VAO LAM GIUA NAM —
  // han muc phep CONG DON theo thoi gian: tai bat ky thang nao, tong ngay phep da
  // cap tu dau nam khong vuot han muc da cong don toi thang do (moi thang lam viec
  // = 1/12 han muc nam; thang vao lam tinh tron 1 thang). Nguoi da lam tu truoc
  // ngay 01/01 cua nam thi dung han muc ca nam ngay tu dau nam.
  const joinedMidYear = emp.startDate > `${year}-01-01`;
  const joinMonthIdx = joinedMidYear
    ? Number(emp.startDate.slice(0, 4)) * 12 + Number(emp.startDate.slice(5, 7))
    : 0;
  const accruedThrough = (monthStr: string): number => {
    if (!joinedMidYear) return quota;
    const idx = Number(monthStr.slice(0, 4)) * 12 + Number(monthStr.slice(5, 7));
    const elapsed = idx - joinMonthIdx + 1;
    if (elapsed <= 0) return 0;
    return Math.min(quota, Math.floor((elapsed * settings.annualLeaveDays) / 12));
  };
  for (const r of rows) {
    if (!r.day.startsWith(`${year}-`) || r.workValue !== 0) continue;
    // Thay doi so 3: ngay 0 roi vao NGAY LE (da la ngay huong luong L) hoac NGAY
    // NGHI TUAN khong phai ngay vang lam viec — khong an vao han muc phep.
    if (dayKind(r.day, holidaySet, settings.weeklyRestDay) !== "thuong") continue;
    const m = monthOf(r.day);
    byMonth[m] ??= { zeroDays: 0, paidLeaveDays: 0, unpaidDays: 0 };
    byMonth[m].zeroDays += 1;
    if (totalPaid < accruedThrough(m)) { byMonth[m].paidLeaveDays += 1; totalPaid += 1; }
    else { byMonth[m].unpaidDays += 1; totalUnpaid += 1; }
  }
  return { quota, byMonth, totalPaid, totalUnpaid };
}

// ---------- Tong hop 1 nguoi x 1 thang (dau ra duy nhat tab Tinh luong doc) ----------
export interface MonthSummary {
  employeeId: string;
  totalWork: number;        // tong ngay cong thuc lam
  sundayWork: number;       // cong lam vao chu nhat (cot CN cua file)
  holidayWork: number;      // cong lam vao ngay le
  zeroDays: number;
  paidLeaveDays: number;    // ngay 0 trong han muc phep (co luong)
  unpaidDays: number;       // ngay 0 vuot han muc (khong luong)
  holidaysInMonth: number;  // so ngay le trong thang theo lich Che do
  otNormal: number; otSunday: number; otHoliday: number;
  waitingDays: number;      // cho viec — theo ngay
  nightHours: number;       // truc dem — theo gio
  unmarked: number;         // o ngay thuong con trong (chua cham)
}

function inEmployment(emp: EmpRow, dayISO: string): boolean {
  return dayISO >= emp.startDate && (!emp.endDate || dayISO <= emp.endDate);
}

export function summarizeEntries(
  emp: EmpRow, month: string, entries: typeof attendanceEntries.$inferSelect[],
  holidaySet: Set<string>, leave: LeaveMonth | undefined, restDow = 0,
): MonthSummary {
  const byDay = new Map(entries.map((e) => [e.day, e]));
  let totalWork = 0, sundayWork = 0, holidayWork = 0, zeroDays = 0;
  let otNormal = 0, otSunday = 0, otHoliday = 0, waitingDays = 0, nightHours = 0, unmarked = 0;
  let holidaysInMonth = 0;
  for (const day of daysOfMonth(month)) {
    const kind = dayKind(day, holidaySet, restDow);
    if (kind === "le") holidaysInMonth += 1;
    if (!inEmployment(emp, day)) continue;
    const e = byDay.get(day);
    const w = e?.workValue ?? null;
    if (w !== null && w !== undefined) {
      totalWork += w;
      if (w > 0 && kind === "chu_nhat") sundayWork += w;
      if (w > 0 && kind === "le") holidayWork += w;
      if (w === 0) zeroDays += 1;
    } else if (kind === "thuong") {
      unmarked += 1;
    }
    const ot = e?.otHours ?? 0;
    if (kind === "le") otHoliday += ot; else if (kind === "chu_nhat") otSunday += ot; else otNormal += ot;
    waitingDays += e?.waitingDays ?? 0;
    nightHours += e?.nightHours ?? 0;
  }
  return {
    employeeId: emp.id, totalWork, sundayWork, holidayWork, zeroDays,
    paidLeaveDays: leave?.paidLeaveDays ?? 0, unpaidDays: leave?.unpaidDays ?? 0,
    holidaysInMonth, otNormal, otSunday, otHoliday, waitingDays, nightHours, unmarked,
  };
}

// ---------- Doc bang cong ----------
export async function listActiveEmployeesInMonth(db: DB, month: string): Promise<EmpRow[]> {
  const days = daysOfMonth(month);
  const first = days[0], last = days[days.length - 1];
  const all = await db.select().from(employees).orderBy(asc(employees.code));
  return all.filter((e) => !e.deletedAt && e.startDate <= last && (!e.endDate || e.endDate >= first));
}

export async function getAttendanceMonth(db: DB, month: string) {
  const year = Number(month.slice(0, 4));
  const holidaySet = await holidaySetOfYear(db, year);
  const restDow = (await getCalcSettings(db)).weeklyRestDay;
  const emps = await listActiveEmployeesInMonth(db, month);
  const entries = await db.select().from(attendanceEntries).where(eq(attendanceEntries.month, month));
  const byEmp = new Map<string, typeof attendanceEntries.$inferSelect[]>();
  for (const e of entries) {
    const arr = byEmp.get(e.employeeId) ?? [];
    arr.push(e);
    byEmp.set(e.employeeId, arr);
  }
  const rows = [];
  for (const emp of emps) {
    const empEntries = byEmp.get(emp.id) ?? [];
    const alloc = await computeLeaveAllocation(db, emp, year);
    rows.push({
      employee: { id: emp.id, code: emp.code, fullName: emp.fullName, startDate: emp.startDate, endDate: emp.endDate },
      entries: Object.fromEntries(empEntries.map((e) => [e.day, {
        workValue: e.workValue, otHours: e.otHours, waitingDays: e.waitingDays, nightHours: e.nightHours,
      }])),
      summary: summarizeEntries(emp, month, empEntries, holidaySet, alloc.byMonth[month], restDow),
    });
  }
  const days = daysOfMonth(month).map((day) => ({ day, kind: dayKind(day, holidaySet, restDow) }));
  const state = await getMonthState(db, month);
  const imports = await db.select().from(attendanceImports)
    .where(eq(attendanceImports.month, month)).orderBy(desc(attendanceImports.createdAt));
  return { month, locked: state.locked, days, rows, imports };
}

// ---------- Ghi o du lieu ----------
export type CellField = "work" | "ot" | "waiting" | "night";
const FIELD_COLUMN: Record<CellField, "workValue" | "otHours" | "waitingDays" | "nightHours"> = {
  work: "workValue", ot: "otHours", waiting: "waitingDays", night: "nightHours",
};

function validateCellValue(field: CellField, value: number | null): void {
  if (field === "work") {
    if (value !== null && value !== 0 && value !== 0.5 && value !== 1) {
      throw new ApiError(422, "INVALID_WORK_VALUE", "Ngày công chỉ nhận 1 · 0,5 · 0 hoặc để trống", "value");
    }
    return;
  }
  if (value === null || Number.isNaN(value) || value < 0 || (value * 2) % 1 !== 0) {
    throw new ApiError(422, "INVALID_STEP", "Giá trị phải là số ≥ 0, lẻ theo bước 0,5", "value");
  }
  if (field === "waiting" && value > 1) {
    throw new ApiError(422, "INVALID_WAITING", "Chờ việc trong 1 ngày không quá 1 ngày", "value");
  }
  if ((field === "ot" || field === "night") && value > 24) {
    throw new ApiError(422, "INVALID_HOURS", "Số giờ trong 1 ngày không quá 24", "value");
  }
}

async function upsertEntry(db: DB, employeeId: string, day: string,
  patch: Partial<{ workValue: number | null; otHours: number; waitingDays: number; nightHours: number }>) {
  const month = monthOf(day);
  const [existing] = await db.select().from(attendanceEntries)
    .where(and(eq(attendanceEntries.employeeId, employeeId), eq(attendanceEntries.day, day))).limit(1);
  const now = new Date().toISOString();
  if (existing) {
    const merged = { ...existing, ...patch };
    if ((merged.workValue === null || merged.workValue === undefined)
      && merged.otHours === 0 && merged.waitingDays === 0 && merged.nightHours === 0) {
      await db.delete(attendanceEntries).where(eq(attendanceEntries.id, existing.id));
      return null;
    }
    await db.update(attendanceEntries).set({ ...patch, updatedAt: now })
      .where(eq(attendanceEntries.id, existing.id));
    return { ...existing, ...patch };
  }
  const [row] = await db.insert(attendanceEntries).values({
    month, employeeId, day,
    workValue: patch.workValue ?? null,
    otHours: patch.otHours ?? 0,
    waitingDays: patch.waitingDays ?? 0,
    nightHours: patch.nightHours ?? 0,
  }).returning();
  return row;
}

export async function setAttendanceCell(db: DB, actor: Actor, input: {
  employeeId: string; day: string; field: CellField; value: number | null;
}) {
  assertWritable(actor);
  const month = monthOf(input.day);
  await assertMonthUnlocked(db, month);
  validateCellValue(input.field, input.value);
  const [emp] = await db.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
  if (!emp) throw new ApiError(404, "NOT_FOUND", "Không thấy nhân viên");
  // O ngoai khoang lam viec tu khoa theo ho so (luat da khoa — phieu QC-L2-02):
  // truoc ngay vao lam HOAC sau ngay nghi viec deu khong ghi duoc, ke ca qua API.
  if (!inEmployment(emp, input.day)) {
    throw new ApiError(422, "DAY_OUT_OF_RANGE",
      `Ngày ${input.day} nằm ngoài khoảng làm việc của ${emp.code} (vào làm ${emp.startDate}${emp.endDate ? `, nghỉ việc ${emp.endDate}` : ""}) — ô bị khóa theo hồ sơ`);
  }
  const [existing] = await db.select().from(attendanceEntries)
    .where(and(eq(attendanceEntries.employeeId, input.employeeId), eq(attendanceEntries.day, input.day))).limit(1);
  const col = FIELD_COLUMN[input.field];
  const oldValue = existing ? existing[col] : (input.field === "work" ? null : 0);
  const newValue = input.field === "work" ? input.value : (input.value ?? 0);
  await upsertEntry(db, input.employeeId, input.day, { [col]: newValue });
  await writeAudit(db, actor, "ATTENDANCE_SET", "attendance", input.employeeId,
    `${emp.code} · ${emp.fullName}`, {
      day: input.day, field: input.field, oldValue, newValue,
    });
  return { ok: true };
}

/** Cham du cong ca thang: dien 1 vao o ngay thuong (khong le, khong chu nhat) dang trong, trong khoang lam viec, khong dien ngay chua toi. Khong de len o da co gia tri. */
export async function fillFullMonth(db: DB, actor: Actor, input: { month: string; employeeId?: string }) {
  assertWritable(actor);
  await assertMonthUnlocked(db, input.month);
  const year = Number(input.month.slice(0, 4));
  const holidaySet = await holidaySetOfYear(db, year);
  const restDow = (await getCalcSettings(db)).weeklyRestDay;
  const emps = (await listActiveEmployeesInMonth(db, input.month))
    .filter((e) => !input.employeeId || e.id === input.employeeId);
  const today = new Date().toISOString().slice(0, 10);
  let count = 0;
  for (const emp of emps) {
    for (const day of daysOfMonth(input.month)) {
      if (day > today) continue; // ngay chua toi — khong dien truoc (nhu ban mau)
      if (!inEmployment(emp, day)) continue;
      if (dayKind(day, holidaySet, restDow) !== "thuong") continue;
      const [existing] = await db.select().from(attendanceEntries)
        .where(and(eq(attendanceEntries.employeeId, emp.id), eq(attendanceEntries.day, day))).limit(1);
      if (existing && existing.workValue !== null && existing.workValue !== undefined) continue;
      await upsertEntry(db, emp.id, day, { workValue: 1 });
      count += 1;
    }
  }
  await writeAudit(db, actor, "ATTENDANCE_FILL", "attendance_month", null,
    `Chấm đủ công tháng ${input.month}`, { month: input.month, employeeId: input.employeeId ?? null, count });
  return { filled: count };
}

/**
 * Xoa cong ca thang (nut "Xoa thang" nhu ban mau): xoa o NC + gio TC cua thang.
 * Cho viec / truc dem la so dem nhap tay rieng cua DNME — GIU NGUYEN.
 */
export async function clearMonth(db: DB, actor: Actor, input: { month: string; employeeId?: string }) {
  assertWritable(actor);
  await assertMonthUnlocked(db, input.month);
  const rows = await db.select().from(attendanceEntries).where(eq(attendanceEntries.month, input.month));
  let count = 0;
  for (const r of rows) {
    if (input.employeeId && r.employeeId !== input.employeeId) continue;
    if (r.workValue === null && r.otHours === 0) continue;
    await upsertEntry(db, r.employeeId, r.day, { workValue: null, otHours: 0 });
    count += 1;
  }
  await writeAudit(db, actor, "ATTENDANCE_CLEAR", "attendance_month", null,
    `Xóa công tháng ${input.month}`, { month: input.month, employeeId: input.employeeId ?? null, count });
  return { cleared: count };
}

/** Chep cong (NC + gio TC) cua ngay truoc sang ngay chi dinh, cho ca danh sach. */
export async function copyDay(db: DB, actor: Actor, input: { month: string; fromDay: string; toDay: string }) {
  assertWritable(actor);
  await assertMonthUnlocked(db, input.month);
  if (monthOf(input.fromDay) !== input.month || monthOf(input.toDay) !== input.month) {
    throw new ApiError(422, "DAY_OUT_OF_MONTH", "Ngày chép phải nằm trong tháng đang chấm");
  }
  const emps = await listActiveEmployeesInMonth(db, input.month);
  let count = 0;
  for (const emp of emps) {
    if (!inEmployment(emp, input.toDay)) continue;
    const [src] = await db.select().from(attendanceEntries)
      .where(and(eq(attendanceEntries.employeeId, emp.id), eq(attendanceEntries.day, input.fromDay))).limit(1);
    await upsertEntry(db, emp.id, input.toDay, {
      workValue: src?.workValue ?? null, otHours: src?.otHours ?? 0,
    });
    count += 1;
  }
  await writeAudit(db, actor, "ATTENDANCE_COPY_DAY", "attendance_month", null,
    `Chép công ${input.fromDay} → ${input.toDay}`, { month: input.month, fromDay: input.fromDay, toDay: input.toDay, count });
  return { copied: count };
}

/** Hoan tac lan sua o gan nhat trong thang (dua tren nhat ky ATTENDANCE_SET). */
export async function undoLastEdit(db: DB, actor: Actor, month: string) {
  assertWritable(actor);
  await assertMonthUnlocked(db, month);
  const logs = await db.select().from(auditLogs)
    .where(eq(auditLogs.action, "ATTENDANCE_SET")).orderBy(desc(auditLogs.createdAt));
  const target = logs.find((l) => {
    const d = l.details as { day?: string } | null;
    return d?.day && monthOf(d.day) === month;
  });
  if (!target) throw new ApiError(404, "NOTHING_TO_UNDO", "Không có lần sửa ô nào trong tháng để hoàn tác");
  const d = target.details as { day: string; field: CellField; oldValue: number | null };
  const col = FIELD_COLUMN[d.field];
  // QC-L2-02: ngay cua o can hoan tac nay da ngoai khoang lam viec (ho so doi sau
  // khi sua) -> khong ghi lai gia tri cu ra ngoai khoang; xoa o thay the.
  const [empU] = await db.select().from(employees).where(eq(employees.id, target.entityId!)).limit(1);
  const restore = empU && inEmployment(empU, d.day)
    ? (d.field === "work" ? d.oldValue : (d.oldValue ?? 0))
    : (d.field === "work" ? null : 0);
  await upsertEntry(db, target.entityId!, d.day, { [col]: restore });
  await writeAudit(db, actor, "ATTENDANCE_UNDO", "attendance", target.entityId, target.entityLabel,
    { day: d.day, field: d.field, restoredValue: d.oldValue, undoneAuditId: target.id });
  return { ok: true, day: d.day, field: d.field };
}

// ---------- Import Excel (xac nhan sau xem truoc) ----------
export interface ImportPersonDays { employeeId: string; days: { day: string; work: number | null; ot: number }[] }
export interface ImportReportPerson {
  employeeId: string; name: string;
  computedNc: number; fileNc: number | null;
  computedTc: number; fileTc: number | null;
  computedCn: number; fileCn: number | null;
  diffs: string[];
}

/** Thay the du lieu NC/TC chua khoa cua thang bang du lieu import (cho viec/truc dem nhap tay duoc giu nguyen). */
export async function applyImport(db: DB, actor: Actor, input: {
  month: string; fileName: string; people: ImportPersonDays[]; report: Record<string, unknown>;
}) {
  assertWritable(actor);
  await assertMonthUnlocked(db, input.month);
  const existing = await db.select().from(attendanceEntries).where(eq(attendanceEntries.month, input.month));
  const byKey = new Map(existing.map((e) => [`${e.employeeId}|${e.day}`, e]));
  const imported = new Map<string, { work: number | null; ot: number }>();
  for (const p of input.people) for (const d of p.days) imported.set(`${p.employeeId}|${d.day}`, { work: d.work, ot: d.ot });
  // QC-L2-02 (hau thu o tang service, ngoai lop loc o xem truoc): ngay ngoai khoang
  // lam viec cua nhan vien khong duoc ghi va cung khong bi import cham vao.
  const empById = new Map((await db.select().from(employees)).map((e) => [e.id, e]));
  const keys = new Set([...byKey.keys(), ...imported.keys()]);
  for (const key of keys) {
    const [employeeId, day] = key.split("|");
    const emp = empById.get(employeeId);
    if (emp && !inEmployment(emp, day)) continue;
    const imp = imported.get(key);
    await upsertEntry(db, employeeId, day, { workValue: imp?.work ?? null, otHours: imp?.ot ?? 0 });
  }
  const [rec] = await db.insert(attendanceImports).values({
    month: input.month, fileName: input.fileName, importedBy: actor.username,
    report: input.report,
  }).returning();
  await writeAudit(db, actor, "ATTENDANCE_IMPORT", "attendance_month", rec.id,
    `Import bảng công ${input.month}`, { month: input.month, fileName: input.fileName, people: input.people.length });
  return rec;
}

export async function latestImport(db: DB, month: string) {
  const [row] = await db.select().from(attendanceImports)
    .where(eq(attendanceImports.month, month)).orderBy(desc(attendanceImports.createdAt)).limit(1);
  return row ?? null;
}
