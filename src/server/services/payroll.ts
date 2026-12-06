import { and, asc, desc, eq, lt } from "drizzle-orm";
import type { DB } from "@/lib/db";
import {
  employees, attendanceEntries, payrollPeriods, payrollEntries, payrollSlips,
  tetBonusRounds, tetBonusItems,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";
import { getCalcSettings, type CalcSettings, type PitBracket } from "./calc-settings";
import { getMoneyAt } from "./employees";
import {
  holidaySetOfYear, summarizeEntries, computeLeaveAllocation, dayKind, setMonthLocked,
} from "./attendance";
import { resolveAllowances } from "./allowance";

export type { PitBracket };

/**
 * Tinh luong — KHUNG TINH MOI (Thay doi so 3, SPEC-KHUNG-TINH-MOI Muc 2+3):
 * MOT mo hinh ngay cong cho moi nguoi: luong co ban / cong chuan x cong huong
 * luong (hl = lv + P + L). Phu cap cong thang thang, khong chia theo ngay cong.
 * Tang ca MOT he so duy nhat tu Cai dat; phan (he so - 1) mien thue.
 * Cho viec 50% theo ngay · truc dem x1,5 (dinh nghia DNME da khoa).
 * Nghi khong luong >= 14 ngay/thang hoac can cu BH = 0 -> thang do KHONG dong
 * bao hiem ca hai phia. Moi tham so doc tu Cai dat gia tri hien hanh.
 * Nguyen tac lam tron: moi DONG TIEN tren phieu lam tron den dong.
 */

/** Thue luy tien tung phan theo bieu o Cai dat. */
export function calcPit(taxableIncome: number, brackets: PitBracket[]): number {
  if (taxableIncome <= 0) return 0;
  let tax = 0;
  let prev = 0;
  for (const b of brackets) {
    const upTo = b.upTo ?? Number.POSITIVE_INFINITY;
    if (taxableIncome > prev) {
      tax += (Math.min(taxableIncome, upTo) - prev) * (b.rate / 100);
      prev = upTo;
    } else break;
  }
  return tax;
}

export type AllowanceGroup = "chiu_thue" | "khong_thue";

export interface SlipInputs {
  payType: "luong_thang" | "cong_nhat";
  laborType: string;
  monthlySalary: number | null;
  dailyRate: number | null;
  insuranceBase: number | null;
  dependentsCount: number;
  lv: number;   // cong di lam thuc te (gom lam chu nhat + lam le)
  P: number;    // ngay 0 trong han phep (huong luong)
  kl: number;   // ngay 0 vuot han phep (khong luong)
  L: number;    // ngay le huong luong (le vao ngay lam viec, khong di lam)
  otHours: number;
  waitingDays: number; nightHours: number;
  allowances: { code: string; name: string; monthlyAmount: number; group: AllowanceGroup }[];
  bonus: number;
  otherDeductions: number;
  advancesTotal: number; // tam ung trong ky + no chuyen tu ky truoc
  advanceDebtIn: number;
  tetBonusInMonth: number; // thuong Tet tra trong thang — cong vao thu nhap tinh thue, tra rieng bang phieu Tet
  // Anh chup Cai dat tai thoi diem tinh (phieu dong bang mang theo de giai trinh)
  standardWorkdays: number; hoursPerDay: number; otCoefficient: number;
  bhxhEmp: number; bhytEmp: number; bhtnEmp: number;
  // Ti le phan cong ty — anh chup de phieu giai trinh khung «Phan doanh nghiep dong» (Muc 5);
  // tuy chon vi phieu dong bang o cac ban truoc chua co cac truong nay.
  bhxhComp?: number; bhytComp?: number; bhtnComp?: number; unionRate?: number;
  personalDeduction: number; dependentDeduction: number;
  // Chi do bo chuyen doi luc doc (slip-model) danh dau: phieu dong bang o DINH DANG
  // KHUNG CU (truoc Thay doi so 3) da duoc chuan hoa de hien thi — xem Delta DK-2-D1.
  legacyFormat?: boolean;
}

export interface SlipData {
  employeeId: string; code: string; fullName: string;
  payType: string; laborType: string;
  inputs: SlipInputs;
  lines: SlipLines;
}

export interface SlipLines {
  luongCong: number;
  phuCapChiuThue: number; phuCapKhongThue: number;
  allowances: { code: string; name: string; monthlyAmount: number; group: AllowanceGroup }[];
  tienTangCa: number; tangCaMienThue: number;
  choViec: number; trucDem: number;
  thuong: number; tongThuNhap: number; // A
  insured: boolean;
  bhxhNld: number; bhytNld: number; bhtnNld: number; baoHiemNld: number;
  bhxhCty: number; bhytCty: number; bhtnCty: number; congDoanCty: number; baoHiemCty: number;
  tongChiPhiCongTy: number; // A + BH cong ty + cong doan
  thuNhapChiuThue: number; thuNhapTinhThue: number; thueTncn: number;
  tamUngNoDauKy: number; tamUngKyNay: number; tamUngApDung: number;
  thuongTetTrongThang: number;
  khauTruKhac: number; thucLanh: number; tamUngNoCuoiKy: number;
}

const R = (n: number) => Math.round(n);
const WAITING_RATE = 0.5;  // cho viec: 50% luong ngay (dinh nghia DNME da khoa)
const NIGHT_RATE = 1.5;    // truc dem: don gia gio x gio x 1,5 (da khoa)
const CAP_MULTIPLIER = 20; // tran BH = 20 lan muc goc (SPEC Muc 3.7)

/** Ham tinh thuan: so vao -> phieu. 3 ca so nghiem thu A/B/C o SPEC-KHUNG-TINH-MOI Muc 7. */
export function calcSlip(
  meta: { employeeId: string; code: string; fullName: string },
  inp: SlipInputs,
  s: CalcSettings,
): SlipData {
  const std = s.standardWorkdays;
  const dailyWage = inp.payType === "cong_nhat"
    ? (inp.dailyRate ?? 0)
    : (inp.monthlySalary ?? 0) / std;
  const hourly = dailyWage / s.hoursPerDay;
  const hl = inp.lv + inp.P + inp.L;

  const luongCong = R(dailyWage * hl);
  const phuCapChiuThue = inp.allowances
    .filter((a) => a.group === "chiu_thue").reduce((sum, a) => sum + a.monthlyAmount, 0);
  const phuCapKhongThue = inp.allowances
    .filter((a) => a.group === "khong_thue").reduce((sum, a) => sum + a.monthlyAmount, 0);
  const tienTangCa = R(hourly * inp.otHours * s.otCoefficient);
  const tangCaMienThue = R(hourly * inp.otHours * (s.otCoefficient - 1));
  const choViec = R(inp.waitingDays * dailyWage * WAITING_RATE);
  const trucDem = R(hourly * inp.nightHours * NIGHT_RATE);
  const thuong = R(inp.bonus);
  const tongThuNhap = luongCong + phuCapChiuThue + phuCapKhongThue
    + tienTangCa + choViec + trucDem + thuong;

  // Bao hiem: nghi khong luong >= 14 ngay hoac can cu = 0 -> khong dong ca hai phia
  const base = inp.insuranceBase ?? 0;
  const insured = base > 0 && inp.kl < 14;
  const cappedSS = Math.min(base, CAP_MULTIPLIER * s.baseSalary);
  const cappedBhtn = Math.min(base, CAP_MULTIPLIER * s.regionalMinWage);
  const bhxhNld = insured ? R(cappedSS * (s.bhxhEmp / 100)) : 0;
  const bhytNld = insured ? R(cappedSS * (s.bhytEmp / 100)) : 0;
  const bhtnNld = insured ? R(cappedBhtn * (s.bhtnEmp / 100)) : 0;
  const baoHiemNld = bhxhNld + bhytNld + bhtnNld;
  const bhxhCty = insured ? R(cappedSS * (s.bhxhComp / 100)) : 0;
  const bhytCty = insured ? R(cappedSS * (s.bhytComp / 100)) : 0;
  const bhtnCty = insured ? R(cappedBhtn * (s.bhtnComp / 100)) : 0;
  const baoHiemCty = bhxhCty + bhytCty + bhtnCty;
  const congDoanCty = insured ? R(cappedSS * (s.unionRate / 100)) : 0;

  // Thue TNCN (thuong Tet tra trong thang cong vao thu nhap tinh thue cua thang)
  const thuNhapChiuThue = tongThuNhap + R(inp.tetBonusInMonth) - phuCapKhongThue - tangCaMienThue;
  const thuNhapTinhThue = Math.max(0,
    thuNhapChiuThue - baoHiemNld - s.personalDeduction - s.dependentDeduction * inp.dependentsCount);
  const thueTncn = R(calcPit(thuNhapTinhThue, s.brackets));

  // Tong hop: thuc lanh khong am; tam ung vuot thanh no ky sau
  const sauTru = tongThuNhap - baoHiemNld - thueTncn - R(inp.otherDeductions);
  const tamUngApDung = Math.min(Math.max(sauTru, 0), inp.advancesTotal);
  const thucLanh = Math.max(sauTru, 0) - tamUngApDung;
  const tamUngNoCuoiKy = inp.advancesTotal - tamUngApDung;

  return {
    employeeId: meta.employeeId, code: meta.code, fullName: meta.fullName,
    payType: inp.payType, laborType: inp.laborType,
    inputs: inp,
    lines: {
      luongCong, phuCapChiuThue, phuCapKhongThue,
      allowances: inp.allowances,
      tienTangCa, tangCaMienThue, choViec, trucDem, thuong, tongThuNhap,
      insured, bhxhNld, bhytNld, bhtnNld, baoHiemNld,
      bhxhCty, bhytCty, bhtnCty, congDoanCty, baoHiemCty,
      tongChiPhiCongTy: tongThuNhap + baoHiemCty + congDoanCty,
      thuNhapChiuThue, thuNhapTinhThue, thueTncn,
      tamUngNoDauKy: inp.advanceDebtIn, tamUngKyNay: inp.advancesTotal - inp.advanceDebtIn,
      tamUngApDung, thuongTetTrongThang: R(inp.tetBonusInMonth),
      khauTruKhac: R(inp.otherDeductions), thucLanh, tamUngNoCuoiKy,
    },
  };
}

// ---------- Tang dich vu: gom dau vao, kiem tra, tinh, chot ky ----------

function monthBounds(month: string): { start: string; end: string } {
  return { start: `${month}-01`, end: `${month}-31` };
}

export async function activeEmployeesInMonth(db: DB, month: string) {
  const { start, end } = monthBounds(month);
  return (await db.select().from(employees).orderBy(asc(employees.code)))
    .filter((e) => !e.deletedAt && e.startDate <= end && (!e.endDate || e.endDate >= start));
}

interface Gathered { emp: typeof employees.$inferSelect; inputs: SlipInputs; unmarked: number }

export async function gatherInputs(db: DB, month: string): Promise<Gathered[]> {
  const emps = await activeEmployeesInMonth(db, month);
  const year = Number(month.slice(0, 4));
  const holidaySet = await holidaySetOfYear(db, year);
  const settings = await getCalcSettings(db);
  const entries = await db.select().from(attendanceEntries).where(eq(attendanceEntries.month, month));
  const periodEntries = await db.select().from(payrollEntries).where(eq(payrollEntries.month, month));
  const out: Gathered[] = [];
  for (const emp of emps) {
    const money = await getMoneyAt(db, emp.id, month);
    const empEntries = entries.filter((e) => e.employeeId === emp.id);
    const alloc = await computeLeaveAllocation(db, emp, year);
    const summary = summarizeEntries(emp, month, empEntries, holidaySet,
      alloc.byMonth[month] ?? { zeroDays: 0, paidLeaveDays: 0, unpaidDays: 0 },
      settings.weeklyRestDay);
    // L: ngay le roi vao ngay lam viec (khong phai ngay nghi tuan) ma khong di lam
    const byDay = new Map(empEntries.map((e) => [e.day, e]));
    let L = 0;
    const [yy, mm] = month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const day = `${month}-${String(d).padStart(2, "0")}`;
      if (day < emp.startDate || (emp.endDate && day > emp.endDate)) continue;
      if (dayKind(day, holidaySet, settings.weeklyRestDay) !== "le") continue;
      if (new Date(`${day}T00:00:00Z`).getUTCDay() === settings.weeklyRestDay) continue;
      const e = byDay.get(day);
      if (!e || e.workValue === null || e.workValue === undefined || e.workValue === 0) L += 1;
    }
    const resolved = await resolveAllowances(db, emp.id, month);
    const sum = (kind: string) => periodEntries
      .filter((x) => x.employeeId === emp.id && x.kind === kind)
      .reduce((s, x) => s + x.amount, 0);
    // No tam ung chuyen tu ky chot gan nhat truoc ky nay
    const [prevSlip] = await db.select().from(payrollSlips)
      .where(and(eq(payrollSlips.employeeId, emp.id), eq(payrollSlips.status, "current"), lt(payrollSlips.month, month)))
      .orderBy(desc(payrollSlips.month)).limit(1);
    const advanceDebtIn = prevSlip ? ((prevSlip.data as SlipData).lines?.tamUngNoCuoiKy ?? 0) : 0;
    // Thuong Tet: dot co ngay tra roi vao thang nay -> cong vao thu nhap tinh thue cua thang
    const tetRounds = await db.select().from(tetBonusRounds);
    const tetRoundIds = new Set(tetRounds.filter((r) => r.payDate.slice(0, 7) === month).map((r) => r.id));
    const tetItems = await db.select().from(tetBonusItems).where(eq(tetBonusItems.employeeId, emp.id));
    const tetBonusInMonth = tetItems
      .filter((i) => tetRoundIds.has(i.roundId))
      .reduce((sum, i) => sum + i.amount, 0);
    out.push({
      emp, unmarked: summary.unmarked,
      inputs: {
        payType: emp.payType as SlipInputs["payType"], laborType: emp.laborType,
        monthlySalary: money.monthly_salary, dailyRate: money.daily_rate, insuranceBase: money.insurance_base,
        dependentsCount: emp.dependentsCount,
        lv: summary.totalWork, P: summary.paidLeaveDays, kl: summary.unpaidDays, L,
        otHours: summary.otNormal + summary.otSunday + summary.otHoliday,
        waitingDays: summary.waitingDays, nightHours: summary.nightHours,
        allowances: resolved
          .filter((a) => a.assigned && a.monthlyAmount !== null)
          .map((a) => ({
            code: a.code, name: a.name, monthlyAmount: a.monthlyAmount!,
            // SPEC Muc 3.2: An trua = khong chiu thue; 3 khoan con lai = chiu thue
            group: (a.code === "an_trua" ? "khong_thue" : "chiu_thue") as AllowanceGroup,
          })),
        bonus: sum("thuong"), otherDeductions: sum("khau_tru_khac"),
        advancesTotal: sum("tam_ung") + advanceDebtIn, advanceDebtIn, tetBonusInMonth,
        standardWorkdays: settings.standardWorkdays,
        hoursPerDay: settings.hoursPerDay,
        otCoefficient: settings.otCoefficient,
        bhxhEmp: settings.bhxhEmp, bhytEmp: settings.bhytEmp, bhtnEmp: settings.bhtnEmp,
        bhxhComp: settings.bhxhComp, bhytComp: settings.bhytComp, bhtnComp: settings.bhtnComp,
        unionRate: settings.unionRate,
        personalDeduction: settings.personalDeduction,
        dependentDeduction: settings.dependentDeduction,
      },
    });
  }
  return out;
}

/** Buoc 1 cua quy trinh ky luong: ra soat dau vao. Con loi thi chua cho tinh. */
export async function checkPayrollInputs(db: DB, month: string): Promise<{ errors: string[] }> {
  const errors: string[] = [];
  const gathered = await gatherInputs(db, month);
  for (const g of gathered) {
    if (g.unmarked > 0) errors.push(`${g.emp.code} · ${g.emp.fullName}: còn ${g.unmarked} ô ngày thường chưa chấm`);
    if (g.emp.payType === "cong_nhat" && g.inputs.dailyRate === null) {
      errors.push(`${g.emp.code} · ${g.emp.fullName}: thiếu đơn giá ngày công`);
    }
    if (g.emp.payType === "luong_thang" && g.inputs.monthlySalary === null) {
      errors.push(`${g.emp.code} · ${g.emp.fullName}: thiếu mức lương tháng`);
    }
    const resolved = await resolveAllowances(db, g.emp.id, month);
    for (const a of resolved) {
      if (a.assigned && a.monthlyAmount === null) {
        errors.push(`${g.emp.code} · ${g.emp.fullName}: phụ cấp «${a.name}» đã gán nhưng chưa nhập mức tiền`);
      }
    }
  }
  return { errors };
}

/** Tinh thu (chua khoa gi). Ky da chot thi tra phieu da dong bang. */
export async function computePayroll(db: DB, month: string): Promise<{ slips: SlipData[]; fromClosed: boolean }> {
  const period = await getPeriod(db, month);
  if (period?.status === "closed") {
    const rows = await db.select().from(payrollSlips)
      .where(and(eq(payrollSlips.month, month), eq(payrollSlips.status, "current")));
    return { slips: rows.map((r) => r.data as SlipData), fromClosed: true };
  }
  const { errors } = await checkPayrollInputs(db, month);
  if (errors.length > 0) {
    throw new ApiError(422, "PAYROLL_INPUT_ERRORS", "Đầu vào kỳ lương chưa đạt — xem danh sách lỗi", undefined, errors);
  }
  const settings = await getCalcSettings(db);
  const gathered = await gatherInputs(db, month);
  return {
    fromClosed: false,
    slips: gathered.map((g) => calcSlip(
      { employeeId: g.emp.id, code: g.emp.code, fullName: g.emp.fullName }, g.inputs, settings,
    )),
  };
}

export async function getPeriod(db: DB, month: string) {
  const [row] = await db.select().from(payrollPeriods).where(eq(payrollPeriods.month, month)).limit(1);
  return row ?? null;
}

async function assertPeriodNotClosed(db: DB, month: string) {
  const period = await getPeriod(db, month);
  if (period?.status === "closed") {
    throw new ApiError(423, "PERIOD_LOCKED", `Kỳ lương ${month} đã chốt — hủy chốt (có lý do) mới sửa được`);
  }
}

// ---------- Khoan nhap tay trong ky ----------
export async function addPayrollEntry(db: DB, actor: Actor, input: {
  month: string; employeeId: string; kind: "tam_ung" | "thuong" | "khau_tru_khac";
  entryDate: string; amount: number; note?: string | null;
}) {
  assertWritable(actor);
  await assertPeriodNotClosed(db, input.month);
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new ApiError(422, "INVALID_AMOUNT", "Số tiền phải là số nguyên đồng > 0");
  }
  if (input.kind === "khau_tru_khac" && !input.note?.trim()) {
    throw new ApiError(422, "MISSING_REASON", "Khấu trừ khác bắt buộc ghi lý do", "note");
  }
  const [row] = await db.insert(payrollEntries).values({
    month: input.month, employeeId: input.employeeId, kind: input.kind,
    entryDate: input.entryDate, amount: input.amount, note: input.note ?? null,
    createdBy: actor.username,
  }).returning();
  await writeAudit(db, actor, "PAYROLL_ENTRY_ADD", "payroll", input.employeeId, null, {
    month: input.month, kind: input.kind, amount: input.amount, entryId: row.id,
  });
  return row;
}

export async function deletePayrollEntry(db: DB, actor: Actor, entryId: string) {
  assertWritable(actor);
  const [row] = await db.select().from(payrollEntries).where(eq(payrollEntries.id, entryId)).limit(1);
  if (!row) throw new ApiError(404, "NOT_FOUND", "Không thấy khoản nhập tay");
  await assertPeriodNotClosed(db, row.month);
  await db.delete(payrollEntries).where(eq(payrollEntries.id, entryId));
  await writeAudit(db, actor, "PAYROLL_ENTRY_DELETE", "payroll", row.employeeId, null, {
    month: row.month, kind: row.kind, amount: row.amount, entryId,
  });
  return { ok: true };
}

export async function listPayrollEntries(db: DB, month: string) {
  return db.select().from(payrollEntries).where(eq(payrollEntries.month, month)).orderBy(asc(payrollEntries.entryDate));
}

// ---------- Chot ky / huy chot ----------
export async function closePeriod(db: DB, actor: Actor, month: string) {
  assertWritable(actor);
  const existing = await getPeriod(db, month);
  if (existing?.status === "closed") throw new ApiError(422, "ALREADY_CLOSED", `Kỳ ${month} đã chốt rồi`);
  const { slips } = await computePayroll(db, month); // tu kiem tra dau vao, loi thi dung
  const closeCount = (existing?.closeCount ?? 0) + 1;
  const now = new Date().toISOString();
  await db.transaction(async (tx) => {
    await tx.update(payrollSlips).set({ status: "superseded" })
      .where(and(eq(payrollSlips.month, month), eq(payrollSlips.status, "current")));
    for (const slip of slips) {
      await tx.insert(payrollSlips).values({
        month, employeeId: slip.employeeId, closeCount, status: "current", data: slip,
      });
    }
    if (existing) {
      await tx.update(payrollPeriods).set({
        status: "closed", closeCount, closedAt: now, closedBy: actor.username, updatedAt: now,
      }).where(eq(payrollPeriods.id, existing.id));
    } else {
      await tx.insert(payrollPeriods).values({
        month, status: "closed", closeCount, closedAt: now, closedBy: actor.username,
      });
    }
  });
  // Khoa bang cong cua thang bang chinh co che khoa cua Lat 2
  await setMonthLocked(db, actor, month, true);
  await writeAudit(db, actor, "PAYROLL_CLOSE", "payroll_period", null, `Chốt kỳ lương ${month}`, {
    month, closeCount, slips: slips.length,
  });
  return { ok: true, closeCount, slips: slips.length };
}

export async function unclosePeriod(db: DB, actor: Actor, input: { month: string; reason: string }) {
  assertWritable(actor);
  if (!input.reason?.trim()) {
    throw new ApiError(422, "MISSING_REASON", "Hủy chốt bắt buộc ghi lý do", "reason");
  }
  const period = await getPeriod(db, input.month);
  if (!period || period.status !== "closed") {
    throw new ApiError(422, "NOT_CLOSED", `Kỳ ${input.month} chưa chốt`);
  }
  const now = new Date().toISOString();
  await db.update(payrollPeriods).set({
    status: "draft", lastUncloseReason: input.reason.trim(), updatedAt: now,
  }).where(eq(payrollPeriods.id, period.id));
  await setMonthLocked(db, actor, input.month, false);
  await writeAudit(db, actor, "PAYROLL_UNCLOSE", "payroll_period", null,
    `Hủy chốt kỳ lương ${input.month}`, { month: input.month, reason: input.reason.trim() });
  return { ok: true };
}
