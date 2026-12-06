import { and, asc, eq } from "drizzle-orm";
import ExcelJS from "exceljs";
import type { DB } from "@/lib/db";
import { payrollSlips, payrollPeriods, employees, auditLogs } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { type SlipData } from "./payroll";
import { computeLeaveAllocation } from "./attendance";
import { adaptLegacySlipData } from "@/features/payslips/slip-model";

/**
 * Bang luong (CHI-TIET-TAB-BANG-LUONG da khoa): chi DOC phieu da dong bang o Lat 3 —
 * khong tinh lai bat ky dong tien nao. Moi lan mo phieu deu ghi nhat ky.
 */

export async function listClosedMonths(db: DB) {
  const rows = await db.select().from(payrollPeriods)
    .where(eq(payrollPeriods.status, "closed")).orderBy(asc(payrollPeriods.month));
  return rows.map((r) => r.month);
}

export async function getClosedSlips(db: DB, month: string): Promise<SlipData[]> {
  const rows = await db.select().from(payrollSlips)
    .where(and(eq(payrollSlips.month, month), eq(payrollSlips.status, "current")))
    .orderBy(asc(payrollSlips.employeeId));
  const emps = await db.select().from(employees);
  const order = new Map(emps.map((e) => [e.id, e.code]));
  // Chuan hoa luc doc: phieu dinh dang khung cu duoc adapt sang mo hinh hien thi
  // (Delta DK-2-D1) — moi be mat doc phieu dong bang deu qua ham nay.
  return rows.map((r) => adaptLegacySlipData(r.data as SlipData))
    .sort((a, b) => (order.get(a.employeeId) ?? "").localeCompare(order.get(b.employeeId) ?? ""));
}

export interface SlipDetail extends SlipData {
  position: string;
  startDate: string; taxCode: string | null; bankName: string | null; bankAccount: string | null;
  leaveQuota: number; leaveUsedTotal: number; leaveRemaining: number;
  insuranceRateTotal: number; // tong ti le NLD tai thang cua phieu (doc tu Che do)
  taxableIncome: number; taxDeductionTotal: number;
  standardWorkdays: number; // ngay cong chuan tai thang cua phieu (doc tu Che do)
  orgName: string;
}

/** Mo phieu chi tiet cua 1 nguoi — GHI NHAT KY moi lan mo (luat cung Muc 7). */
export async function viewSlipDetail(
  db: DB, actor: Actor, input: { month: string; employeeId: string; orgName: string },
): Promise<SlipDetail> {
  const slips = await getClosedSlips(db, input.month);
  const slip = slips.find((s) => s.employeeId === input.employeeId);
  if (!slip) throw new ApiError(404, "NOT_FOUND", "Không thấy phiếu của kỳ đã chốt này");
  const [emp] = await db.select().from(employees).where(eq(employees.id, input.employeeId)).limit(1);
  await writeAudit(db, actor, "PAYSLIP_VIEW", "employee", input.employeeId,
    `${slip.code} · ${slip.fullName}`, { month: input.month });

  // Can cu giai trinh: toan bo nam ngay trong phieu dong bang (dong tien + anh
  // chup Cai dat tai thoi diem tinh) — khong doc lai tham so hien hanh.
  let leaveQuota = 0, leaveUsedTotal = 0;
  if (emp) {
    const alloc = await computeLeaveAllocation(db, emp, Number(input.month.slice(0, 4)));
    leaveQuota = alloc.quota;
    leaveUsedTotal = alloc.totalPaid;
  }
  const inp = slip.inputs;
  return {
    ...slip,
    position: emp?.position ?? "",
    startDate: emp?.startDate ?? "", taxCode: emp?.taxCode ?? null,
    bankName: emp?.bankName ?? null, bankAccount: emp?.bankAccount ?? null,
    leaveQuota, leaveUsedTotal, leaveRemaining: Math.max(0, leaveQuota - leaveUsedTotal),
    insuranceRateTotal: (inp.bhxhEmp ?? 0) + (inp.bhytEmp ?? 0) + (inp.bhtnEmp ?? 0),
    taxableIncome: slip.lines.thuNhapChiuThue,
    taxDeductionTotal: (inp.personalDeduction ?? 0) + (inp.dependentDeduction ?? 0) * inp.dependentsCount,
    standardWorkdays: inp.standardWorkdays,
    orgName: input.orgName,
  };
}

// ---------- Tong hop nam ----------
export interface YearSummaryRow {
  employeeId: string; code: string; fullName: string;
  tongThuNhap: number; baoHiemNld: number; baoHiemCty: number;
  thue: number; thucLanh: number; thuongTet: number;
}

export async function getYearSummary(db: DB, year: number): Promise<YearSummaryRow[]> {
  const slips = await db.select().from(payrollSlips).where(eq(payrollSlips.status, "current"));
  const inYear = slips.filter((s) => s.month.startsWith(`${year}-`));
  const byEmp = new Map<string, YearSummaryRow>();
  for (const s of inYear) {
    const d = s.data as SlipData;
    const row = byEmp.get(s.employeeId) ?? {
      employeeId: s.employeeId, code: d.code, fullName: d.fullName,
      tongThuNhap: 0, baoHiemNld: 0, baoHiemCty: 0, thue: 0, thucLanh: 0, thuongTet: 0,
    };
    row.tongThuNhap += d.lines.tongThuNhap;
    row.baoHiemNld += d.lines.baoHiemNld;
    row.baoHiemCty += d.lines.baoHiemCty;
    row.thue += d.lines.thueTncn;
    row.thucLanh += d.lines.thucLanh;
    byEmp.set(s.employeeId, row);
  }
  // Thuong Tet cua nam (dot theo nam, khong theo thang tra)
  const { tetBonusRounds, tetBonusItems } = await import("@/lib/db/schema");
  const rounds = await db.select().from(tetBonusRounds).where(eq(tetBonusRounds.year, year));
  if (rounds.length > 0) {
    const items = await db.select().from(tetBonusItems);
    for (const r of rounds) {
      for (const i of items.filter((x) => x.roundId === r.id)) {
        const row = byEmp.get(i.employeeId);
        if (row) row.thuongTet += i.amount;
        else {
          const [emp] = await db.select().from(employees).where(eq(employees.id, i.employeeId)).limit(1);
          byEmp.set(i.employeeId, {
            employeeId: i.employeeId, code: emp?.code ?? "?", fullName: emp?.fullName ?? "?",
            tongThuNhap: 0, baoHiemNld: 0, baoHiemCty: 0, thue: 0, thucLanh: 0, thuongTet: i.amount,
          });
        }
      }
    }
  }
  return [...byEmp.values()].sort((a, b) => a.code.localeCompare(b.code));
}

// ---------- Xuat Excel (exceljs — QĐ-08) ----------
function slipSheetRows(slips: SlipData[]): (string | number)[][] {
  const header = ["Mã NV", "Họ tên", "Hình thức", "Lương chính", "Tăng ca", "Chờ việc", "Trực đêm",
    "Ăn trưa", "Xăng xe", "Trách nhiệm", "Quản lý", "Phụ cấp khác", "Thưởng", "Tổng thu nhập",
    "Bảo hiểm NLĐ", "Thuế TNCN", "Tạm ứng trừ", "Khấu trừ khác", "Thực lãnh", "Nợ ứng cuối kỳ", "Bảo hiểm công ty đóng"];
  const rows: (string | number)[][] = [header];
  for (const s of slips) {
    const byCode = new Map(s.lines.allowances.map((a) => [a.code, a.monthlyAmount]));
    const known = ["an_trua", "xang_xe", "trach_nhiem", "quan_ly"];
    const other = s.lines.allowances.filter((a) => !known.includes(a.code)).reduce((sum, a) => sum + a.monthlyAmount, 0);
    rows.push([
      s.code, s.fullName, s.payType === "cong_nhat" ? "Công nhật" : "Lương tháng",
      s.lines.luongCong, s.lines.tienTangCa, s.lines.choViec, s.lines.trucDem,
      byCode.get("an_trua") ?? 0, byCode.get("xang_xe") ?? 0, byCode.get("trach_nhiem") ?? 0, byCode.get("quan_ly") ?? 0,
      other, s.lines.thuong, s.lines.tongThuNhap, s.lines.baoHiemNld, s.lines.thueTncn,
      s.lines.tamUngApDung, s.lines.khauTruKhac, s.lines.thucLanh, s.lines.tamUngNoCuoiKy, s.lines.baoHiemCty,
    ]);
  }
  return rows;
}

export async function buildPeriodExcel(db: DB, actor: Actor, month: string): Promise<Buffer> {
  const slips = await getClosedSlips(db, month);
  if (slips.length === 0) throw new ApiError(404, "NOT_FOUND", `Kỳ ${month} chưa chốt hoặc không có phiếu`);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Bang luong ${month}`);
  for (const row of slipSheetRows(slips)) ws.addRow(row);
  ws.getRow(1).font = { bold: true };
  await writeAudit(db, actor, "PAYSLIP_EXPORT", "payroll_period", null,
    `Xuất Excel bảng lương ${month}`, { month, kind: "excel_period", people: slips.length });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function buildYearExcel(db: DB, actor: Actor, year: number): Promise<Buffer> {
  const rows = await getYearSummary(db, year);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`Tong hop ${year}`);
  ws.addRow(["Mã NV", "Họ tên", "Tổng thu nhập", "Bảo hiểm NLĐ", "Bảo hiểm công ty", "Thuế đã khấu trừ", "Tổng thực lãnh", "Thưởng Tết"]);
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    ws.addRow([r.code, r.fullName, r.tongThuNhap, r.baoHiemNld, r.baoHiemCty, r.thue, r.thucLanh, r.thuongTet]);
  }
  await writeAudit(db, actor, "PAYSLIP_EXPORT", "payroll_period", null,
    `Xuất Excel tổng hợp năm ${year}`, { year, kind: "excel_year", people: rows.length });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function recentAudit(db: DB, limit = 8) {
  const { desc } = await import("drizzle-orm");
  return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
}
