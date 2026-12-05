import { and, asc, desc, eq, lt } from "drizzle-orm";
import type { DB } from "@/lib/db";
import {
  employees, dependents, attendanceEntries, payrollPeriods, payrollEntries, payrollSlips,
  tetBonusRounds, tetBonusItems,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";
import { getParamsAt } from "./regime";
import { getMoneyAt } from "./employees";
import {
  holidaySetOfYear, summarizeEntries, computeLeaveAllocation, dayKind, setMonthLocked,
} from "./attendance";
import { resolveAllowances } from "./allowance";

/**
 * Tinh luong DNME (CHI-TIET-TAB-TINH-LUONG da khoa).
 * Nguyen tac: so trung gian KHONG lam tron; moi dong tien tren phieu lam tron den dong.
 * Moi tham so (ti le BH, tran, giam tru, bieu thue, he so) doc tu tab Che do — khong so cung.
 */

export interface PitBracket { upTo: number | null; rate: number }

export interface PayrollParams {
  standardWorkdays: number;
  otWeekdayRate: number; otSundayRate: number; otHolidayRate: number;
  waitingRate: number; nightRate: number;
  bhxhEmp: number; bhytEmp: number; bhtnEmp: number;
  bhxhComp: number; bhytComp: number; bhtnComp: number;
  capBhxhBhyt: number; // 20 x luong co so (tu suy, khong ghi cung)
  capBhtn: number;      // 20 x luong toi thieu vung (tu suy)
  personalDeduction: number; dependentDeduction: number;
  brackets: PitBracket[];
  mealCap: number;
}

/** Thue luy tien tung phan. Ca khoa: 20.000.000 voi bieu 2026 -> 1.500.000. */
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

export interface SlipInputs {
  payType: "luong_thang" | "cong_nhat";
  laborType: string;
  monthlySalary: number | null;
  dailyRate: number | null;
  insuranceBase: number | null;
  dependentsCount: number;
  W: number; S: number; H: number; P: number; U: number;
  halfShortfall: number;
  paidHolidaysNotWorked: number;
  otNormal: number; otSunday: number; otHoliday: number;
  waitingDays: number; nightHours: number;
  allowances: {
    code: string; name: string; monthlyAmount: number;
    taxable: boolean; mealCapApplies: boolean; inInsuranceBase: boolean;
  }[];
  bonus: number;
  otherDeductions: number;
  advancesTotal: number; // tam ung trong ky + no chuyen tu ky truoc
  advanceDebtIn: number;
  tetBonusInMonth: number; // thuong Tet tra trong thang nay — chi cong vao thu nhap tinh thue, tra rieng bang phieu Tet
}

export interface SlipData {
  employeeId: string; code: string; fullName: string;
  payType: string; laborType: string;
  inputs: Omit<SlipInputs, "allowances" | "bonus" | "otherDeductions" | "advancesTotal" | "advanceDebtIn"> & {
    allowances: SlipInputs["allowances"];
  };
  lines: SlipLines;
}

export interface SlipLines {
  congChinh: number; tienPhep: number; tienLeKhongDiLam: number;
  congThemChuNhat: number; congThemLe: number; luongChinh: number;
  tangCa: number; choViec: number; trucDem: number;
  allowances: { code: string; name: string; monthlyAmount: number; amount: number }[];
  phuCapTong: number; thuong: number; tongThuNhap: number;
  bhxhNld: number; bhytNld: number; bhtnNld: number; baoHiemNld: number;
  bhxhCty: number; bhytCty: number; bhtnCty: number; baoHiemCty: number;
  thueTncn: number;
  tamUngNoDauKy: number; tamUngKyNay: number; tamUngApDung: number;
  thuongTetTrongThang: number;
  khauTruKhac: number; thucLanh: number; tamUngNoCuoiKy: number;
}

const R = (n: number) => Math.round(n);

/** Ham tinh thuan: so vao -> phieu. 7 ca so khoa cua ban chi tiet kiem o day. */
export function calcSlip(
  meta: { employeeId: string; code: string; fullName: string },
  inp: SlipInputs,
  p: PayrollParams,
): SlipData {
  const std = p.standardWorkdays;
  const dailyWage = inp.payType === "cong_nhat"
    ? (inp.dailyRate ?? 0)
    : (inp.monthlySalary ?? 0) / std;
  const hourly = dailyWage / 8;
  const actualDays = inp.W + inp.S + inp.H;

  let congChinh = 0, tienPhep = 0, tienLe = 0, congThemCN = 0, congThemLe = 0;
  if (inp.payType === "cong_nhat") {
    congChinh = dailyWage * (inp.W + inp.S * (p.otSundayRate / 100) + inp.H * (p.otHolidayRate / 100));
    tienPhep = dailyWage * inp.P;
    tienLe = dailyWage * inp.paidHolidaysNotWorked;
  } else {
    const truNgay = ((inp.monthlySalary ?? 0) / std) * (inp.U + inp.halfShortfall);
    congChinh = (inp.monthlySalary ?? 0) - truNgay;
    congThemCN = dailyWage * inp.S * (p.otSundayRate / 100);
    congThemLe = dailyWage * inp.H * (p.otHolidayRate / 100);
  }
  const luongChinh = congChinh + tienPhep + tienLe + congThemCN + congThemLe;

  const tangCa = hourly * (
    inp.otNormal * (p.otWeekdayRate / 100)
    + inp.otSunday * (p.otSundayRate / 100)
    + inp.otHoliday * (p.otHolidayRate / 100)
  );
  const choViec = inp.waitingDays * dailyWage * (p.waitingRate / 100);
  const trucDem = hourly * inp.nightHours * (p.nightRate / 100);

  // Phu cap: (tien thang / ngay chuan) x ngay cong thuc te — ca 4 khoan cung co che
  const allowanceLines = inp.allowances.map((a) => ({
    code: a.code, name: a.name, monthlyAmount: a.monthlyAmount,
    amount: R((a.monthlyAmount / std) * actualDays),
    rawAmount: (a.monthlyAmount / std) * actualDays,
  }));
  const phuCapTong = allowanceLines.reduce((s, a) => s + a.amount, 0);

  // Bao hiem: chi chinh thuc/van phong co can cu; tran tu suy tu tham so
  const insured = inp.laborType !== "thoi_vu" && inp.insuranceBase !== null;
  const baseForInsurance = insured
    ? (inp.insuranceBase ?? 0) + inp.allowances
      .filter((a) => a.inInsuranceBase)
      .reduce((s, a) => s + (a.monthlyAmount / std) * actualDays, 0)
    : 0;
  const cappedSS = Math.min(baseForInsurance, p.capBhxhBhyt);
  const cappedBhtn = Math.min(baseForInsurance, p.capBhtn);
  const bhxhNld = insured ? R(cappedSS * (p.bhxhEmp / 100)) : 0;
  const bhytNld = insured ? R(cappedSS * (p.bhytEmp / 100)) : 0;
  const bhtnNld = insured ? R(cappedBhtn * (p.bhtnEmp / 100)) : 0;
  const baoHiemNld = bhxhNld + bhytNld + bhtnNld;
  const bhxhCty = insured ? R(cappedSS * (p.bhxhComp / 100)) : 0;
  const bhytCty = insured ? R(cappedSS * (p.bhytComp / 100)) : 0;
  const bhtnCty = insured ? R(cappedBhtn * (p.bhtnComp / 100)) : 0;
  const baoHiemCty = bhxhCty + bhytCty + bhtnCty;

  // Thue TNCN: an trua chi tinh phan vuot han muc; cac khoan tat co chiu thue thi khong vao
  const taxableAllowances = inp.allowances.reduce((s, a) => {
    const raw = (a.monthlyAmount / std) * actualDays;
    if (a.mealCapApplies) return s + Math.max(0, raw - p.mealCap);
    return s + (a.taxable ? raw : 0);
  }, 0);
  const taxableIncomeRaw = luongChinh + tangCa + choViec + trucDem + taxableAllowances + inp.bonus + inp.tetBonusInMonth - baoHiemNld;
  const taxIncome = taxableIncomeRaw - p.personalDeduction - p.dependentDeduction * inp.dependentsCount;
  const thueTncn = R(calcPit(taxIncome, p.brackets));

  // Tong hop: cac dong da lam tron; thuc lanh khong am; tam ung vuot thanh no ky sau
  const tongThuNhap = R(luongChinh) + R(tangCa) + R(choViec) + R(trucDem) + phuCapTong + R(inp.bonus);
  const sauTru = tongThuNhap - baoHiemNld - thueTncn - R(inp.otherDeductions);
  const tamUngApDung = Math.min(Math.max(sauTru, 0), inp.advancesTotal);
  const thucLanh = Math.max(sauTru, 0) - tamUngApDung;
  const tamUngNoCuoiKy = inp.advancesTotal - tamUngApDung;

  return {
    employeeId: meta.employeeId, code: meta.code, fullName: meta.fullName,
    payType: inp.payType, laborType: inp.laborType,
    inputs: {
      payType: inp.payType, laborType: inp.laborType,
      monthlySalary: inp.monthlySalary, dailyRate: inp.dailyRate, insuranceBase: inp.insuranceBase,
      dependentsCount: inp.dependentsCount,
      W: inp.W, S: inp.S, H: inp.H, P: inp.P, U: inp.U,
      halfShortfall: inp.halfShortfall, paidHolidaysNotWorked: inp.paidHolidaysNotWorked,
      otNormal: inp.otNormal, otSunday: inp.otSunday, otHoliday: inp.otHoliday,
      waitingDays: inp.waitingDays, nightHours: inp.nightHours,
      allowances: inp.allowances, tetBonusInMonth: inp.tetBonusInMonth,
    },
    lines: {
      congChinh: R(congChinh), tienPhep: R(tienPhep), tienLeKhongDiLam: R(tienLe),
      congThemChuNhat: R(congThemCN), congThemLe: R(congThemLe),
      luongChinh: R(luongChinh),
      tangCa: R(tangCa), choViec: R(choViec), trucDem: R(trucDem),
      allowances: allowanceLines.map(({ code, name, monthlyAmount, amount }) => ({ code, name, monthlyAmount, amount })),
      phuCapTong, thuong: R(inp.bonus), tongThuNhap,
      bhxhNld, bhytNld, bhtnNld, baoHiemNld,
      bhxhCty, bhytCty, bhtnCty, baoHiemCty,
      thueTncn,
      tamUngNoDauKy: inp.advanceDebtIn, tamUngKyNay: inp.advancesTotal - inp.advanceDebtIn,
      tamUngApDung, thuongTetTrongThang: R(inp.tetBonusInMonth), khauTruKhac: R(inp.otherDeductions),
      thucLanh, tamUngNoCuoiKy,
    },
  };
}

// ---------- Tang dich vu: doc tham so, gom dau vao, kiem tra, tinh, chot ky ----------

const REQUIRED_PARAMS: [string, string][] = [
  ["standard_workdays", "Ngày công chuẩn"],
  ["ot_weekday_rate", "Hệ số tăng ca ngày thường"],
  ["ot_sunday_rate", "Hệ số tăng ca chủ nhật"],
  ["ot_holiday_rate", "Hệ số tăng ca ngày lễ"],
  ["waiting_work_rate", "Tỉ lệ chờ việc"],
  ["night_duty_rate", "Hệ số trực đêm"],
  ["bhxh_employee", "BHXH phần người lao động"], ["bhyt_employee", "BHYT phần người lao động"],
  ["bhtn_employee", "BHTN phần người lao động"],
  ["bhxh_company", "BHXH phần công ty"], ["bhyt_company", "BHYT phần công ty"],
  ["bhtn_company", "BHTN phần công ty"],
  ["bhxh_bhyt_cap_multiplier", "Trần BHXH/BHYT"], ["bhtn_cap_multiplier", "Trần BHTN"],
  ["base_salary", "Lương cơ sở"], ["regional_min_wage", "Lương tối thiểu vùng"],
  ["pit_personal_deduction", "Giảm trừ bản thân"], ["pit_dependent_deduction", "Giảm trừ người phụ thuộc"],
  ["pit_brackets", "Biểu thuế lũy tiến"], ["meal_tax_free_cap", "Hạn mức ăn ca không thuế"],
];

export async function loadParams(db: DB, month: string): Promise<{ params: PayrollParams | null; missing: string[] }> {
  const rows = await getParamsAt(db, month);
  const map = new Map(rows.map((r) => [r.paramKey, r]));
  const missing: string[] = [];
  for (const [key, label] of REQUIRED_PARAMS) if (!map.has(key)) missing.push(`${label} (${key})`);
  if (missing.length > 0) return { params: null, missing };
  const num = (k: string) => map.get(k)!.valueNum ?? 0;
  let brackets: PitBracket[] = [];
  try { brackets = JSON.parse(map.get("pit_brackets")!.valueText ?? "[]") as PitBracket[]; }
  catch { return { params: null, missing: ["Biểu thuế lũy tiến (pit_brackets) — dữ liệu JSON hỏng"] }; }
  return {
    missing: [],
    params: {
      standardWorkdays: num("standard_workdays"),
      otWeekdayRate: num("ot_weekday_rate"), otSundayRate: num("ot_sunday_rate"), otHolidayRate: num("ot_holiday_rate"),
      waitingRate: num("waiting_work_rate"), nightRate: num("night_duty_rate"),
      bhxhEmp: num("bhxh_employee"), bhytEmp: num("bhyt_employee"), bhtnEmp: num("bhtn_employee"),
      bhxhComp: num("bhxh_company"), bhytComp: num("bhyt_company"), bhtnComp: num("bhtn_company"),
      capBhxhBhyt: num("bhxh_bhyt_cap_multiplier") * num("base_salary"),
      capBhtn: num("bhtn_cap_multiplier") * num("regional_min_wage"),
      personalDeduction: num("pit_personal_deduction"), dependentDeduction: num("pit_dependent_deduction"),
      brackets, mealCap: num("meal_tax_free_cap"),
    },
  };
}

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
  const entries = await db.select().from(attendanceEntries).where(eq(attendanceEntries.month, month));
  const deps = await db.select().from(dependents);
  const periodEntries = await db.select().from(payrollEntries).where(eq(payrollEntries.month, month));
  const out: Gathered[] = [];
  for (const emp of emps) {
    const money = await getMoneyAt(db, emp.id, month);
    const empEntries = entries.filter((e) => e.employeeId === emp.id);
    const alloc = await computeLeaveAllocation(db, emp, year);
    const summary = summarizeEntries(emp, month, empEntries, holidaySet,
      alloc.byMonth[month] ?? { zeroDays: 0, paidLeaveDays: 0, unpaidDays: 0 });
    // Phan thieu cua ngay nua cong (chi ngay thuong) + ngay le khong di lam (cho cong nhat)
    const byDay = new Map(empEntries.map((e) => [e.day, e]));
    let halfShortfall = 0;
    let paidHolidaysNotWorked = 0;
    const [yy, mm] = month.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    for (let d = 1; d <= daysInMonth; d++) {
      const day = `${month}-${String(d).padStart(2, "0")}`;
      if (day < emp.startDate || (emp.endDate && day > emp.endDate)) continue;
      const kind = dayKind(day, holidaySet);
      const e = byDay.get(day);
      if (kind === "thuong" && e?.workValue === 0.5) halfShortfall += 0.5;
      if (kind === "le" && new Date(`${day}T00:00:00Z`).getUTCDay() !== 0) {
        if (!e || e.workValue === null || e.workValue === undefined || e.workValue === 0) paidHolidaysNotWorked += 1;
      }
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
        dependentsCount: deps.filter((d) => d.employeeId === emp.id).length,
        W: summary.totalWork - summary.sundayWork - summary.holidayWork,
        S: summary.sundayWork, H: summary.holidayWork,
        P: summary.paidLeaveDays, U: summary.unpaidDays,
        halfShortfall, paidHolidaysNotWorked,
        otNormal: summary.otNormal, otSunday: summary.otSunday, otHoliday: summary.otHoliday,
        waitingDays: summary.waitingDays, nightHours: summary.nightHours,
        allowances: resolved
          .filter((a) => a.assigned && a.monthlyAmount !== null)
          .map((a) => ({
            code: a.code, name: a.name, monthlyAmount: a.monthlyAmount!,
            taxable: a.taxable, mealCapApplies: a.mealCapApplies, inInsuranceBase: a.inInsuranceBase,
          })),
        bonus: sum("thuong"), otherDeductions: sum("khau_tru_khac"),
        advancesTotal: sum("tam_ung") + advanceDebtIn, advanceDebtIn, tetBonusInMonth,
      },
    });
  }
  return out;
}

/** Buoc 1 cua quy trinh ky luong: ra soat dau vao. Con loi thi chua cho tinh. */
export async function checkPayrollInputs(db: DB, month: string): Promise<{ errors: string[] }> {
  const errors: string[] = [];
  const { missing } = await loadParams(db, month);
  for (const m of missing) errors.push(`Tham số chế độ chưa có hiệu lực cho tháng ${month}: ${m}`);
  const gathered = await gatherInputs(db, month);
  for (const g of gathered) {
    if (g.unmarked > 0) errors.push(`${g.emp.code} · ${g.emp.fullName}: còn ${g.unmarked} ô ngày thường chưa chấm`);
    if (g.emp.laborType !== "thoi_vu" && g.inputs.insuranceBase === null) {
      errors.push(`${g.emp.code} · ${g.emp.fullName}: nhân viên chính thức/văn phòng thiếu căn cứ đóng bảo hiểm`);
    }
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
  const { params } = await loadParams(db, month);
  const gathered = await gatherInputs(db, month);
  return {
    fromClosed: false,
    slips: gathered.map((g) => calcSlip(
      { employeeId: g.emp.id, code: g.emp.code, fullName: g.emp.fullName }, g.inputs, params!,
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
