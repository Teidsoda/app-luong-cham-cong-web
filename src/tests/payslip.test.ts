import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import ExcelJS from "exceljs";
import { createTestDb, type DB } from "@/lib/db";
import { auditLogs, attendanceImports } from "@/lib/db/schema";
import { createEmployee } from "@/server/services/employees";
import { fillFullMonth } from "@/server/services/attendance";
import { computePayroll, closePeriod } from "@/server/services/payroll";
import { getClosedSlips, viewSlipDetail, getYearSummary, buildPeriodExcel } from "@/server/services/payslip";
import { createTetRound, setTetItem, listTetRounds, viewTetSlip } from "@/server/services/tet";
import { getDashboard } from "@/server/services/dashboard";
import { currentMonth } from "@/lib/labels";

const admin = { username: "quantri", role: "admin" };
const M = currentMonth(); // thang hien tai cua moi truong test
// PREV la thang lien truoc cua M — PHAI suy tu M (ban dau ghi cung "2026-10"
// khi thang hien tai la 2026-11; sang 2026-12 thi ca kich ban do vi Dashboard
// xet thang truoc cua thang hien tai that).
const PREV = (() => {
  const [y, m] = M.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
})();
const YEAR = Number(M.slice(0, 4));

let db: DB;
let e1 = ""; // luong thang 15tr, can cu BH 10tr
let e2 = ""; // luong thang 20tr, can cu BH 10tr — nguoi co thuong Tet

beforeAll(async () => {
  db = await createTestDb(true);
  const a = await createEmployee(db, admin, {
    fullName: "Bảng Lương Một", laborType: "chinh_thuc", position: "cong_nhan",
    payType: "luong_thang", startDate: "2026-01-01",
    monthlySalary: 15_000_000, insuranceBase: 10_000_000, moneyEffectiveMonth: "2026-01", confirmWarnings: true,
  });
  e1 = a.id;
  const b = await createEmployee(db, admin, {
    fullName: "Bảng Lương Hai", laborType: "chinh_thuc", position: "ky_su",
    payType: "luong_thang", startDate: "2026-01-01",
    monthlySalary: 20_000_000, insuranceBase: 10_000_000, moneyEffectiveMonth: "2026-01", confirmWarnings: true,
  });
  e2 = b.id;
});

describe("Lát 4 — Bảng lương + Thưởng Tết + Tổng hợp năm + Dashboard (kịch bản nối tiếp)", () => {
  it("Dashboard khi chưa có dữ liệu: cảnh báo chưa có bảng công, chưa có kỳ chốt", async () => {
    const d = await getDashboard(db);
    expect(d.periodStatus).toBe("no_data");
    expect(d.warnings.map((w) => w.key)).toContain("no_attendance");
    expect(d.latestClosed).toBeNull();
  });

  it("Kỳ trước có bảng công nhưng chưa chốt → cảnh báo; kỳ này tạm tính khi chưa chốt", async () => {
    for (const id of [e1, e2]) await fillFullMonth(db, admin, { month: PREV, employeeId: id });
    let d = await getDashboard(db);
    expect(d.warnings.map((w) => w.key)).toContain("prev_unclosed");
    for (const id of [e1, e2]) await fillFullMonth(db, admin, { month: M, employeeId: id });
    d = await getDashboard(db);
    expect(d.provisional).not.toBeNull();
  });

  it("Thưởng Tết: ca số thuế — lương tháng 20tr + thưởng 10tr trả trong tháng → thuế 845.000đ", async () => {
    const before = await computePayroll(db, M);
    const sBefore = before.slips.find((s) => s.employeeId === e2)!;
    // Chiu thue: 20.000.000 − BH 1.050.000 − giam tru 15.500.000 = 3.450.000 → 5% = 172.500
    expect(sBefore.lines.thueTncn).toBe(172_500);
    expect(sBefore.lines.thuongTetTrongThang).toBe(0);

    const round = await createTetRound(db, admin, { year: YEAR + 1, payDate: `${M}-20` });
    await setTetItem(db, admin, { roundId: round.id, employeeId: e2, amount: 10_000_000 });

    const after = await computePayroll(db, M);
    const sAfter = after.slips.find((s) => s.employeeId === e2)!;
    // Cong 10tr vao thu nhap tinh thue: 13.450.000 → 10tr×5% + 3,45tr×10% = 845.000
    expect(sAfter.lines.thuongTetTrongThang).toBe(10_000_000);
    expect(sAfter.lines.thueTncn).toBe(845_000);
    // Thuong tra rieng: tong thu nhap khong doi, thuc lanh chi giam dung phan thue tang
    expect(sAfter.lines.tongThuNhap).toBe(sBefore.lines.tongThuNhap);
    expect(sAfter.lines.thucLanh).toBe(sBefore.lines.thucLanh - (845_000 - 172_500));

    // Phieu Tet rieng — chi chua thuong
    const rounds = await listTetRounds(db);
    const item = rounds[0].items.find((i) => i.employeeId === e2)!;
    const view = await viewTetSlip(db, admin, item.id);
    expect(view.item.amount).toBe(10_000_000);
    expect(view.round?.year).toBe(YEAR + 1);
  });

  it("Chốt 2 kỳ → Bảng lương đọc đúng phiếu đóng băng từng dòng; xem phiếu có nhật ký", async () => {
    await closePeriod(db, admin, PREV);
    await closePeriod(db, admin, M);
    const closed = await getClosedSlips(db, M);
    expect(closed).toHaveLength(2);
    const e2Slip = closed.find((s) => s.employeeId === e2)!;
    expect(e2Slip.lines.thueTncn).toBe(845_000); // thue co thuong Tet da dong bang cung phieu

    const detail = await viewSlipDetail(db, admin, { month: M, employeeId: e1, orgName: "" });
    const e1Slip = closed.find((s) => s.employeeId === e1)!;
    expect(detail.lines).toEqual(e1Slip.lines);
    expect(detail.insuranceRateTotal).toBeCloseTo(10.5, 5);

    const logs = await db.select().from(auditLogs).where(eq(auditLogs.action, "PAYSLIP_VIEW"));
    expect(logs.some((l) => l.entityId === e1)).toBe(true);
  });

  it("Excel kỳ mở đọc được và khớp thực lãnh trên phiếu", async () => {
    const buf = await buildPeriodExcel(db, admin, M);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as never);
    const ws = wb.worksheets[0];
    const closed = await getClosedSlips(db, M);
    const nets = new Map<string, number>();
    ws.eachRow((row) => { nets.set(String(row.getCell(1).value), Number(row.getCell(19).value)); });
    for (const s of closed) expect(nets.get(s.code)).toBe(s.lines.thucLanh);
  });

  it("Tổng hợp năm = cộng dọc 2 kỳ đã chốt + thưởng Tết của năm", async () => {
    const round = await createTetRound(db, admin, { year: YEAR, payDate: `${YEAR}-12-25` });
    await setTetItem(db, admin, { roundId: round.id, employeeId: e1, amount: 5_000_000 });
    const rows = await getYearSummary(db, YEAR);
    const sOct = (await getClosedSlips(db, PREV)).find((s) => s.employeeId === e1)!;
    const sNov = (await getClosedSlips(db, M)).find((s) => s.employeeId === e1)!;
    const row = rows.find((r) => r.employeeId === e1)!;
    expect(row.tongThuNhap).toBe(sOct.lines.tongThuNhap + sNov.lines.tongThuNhap);
    expect(row.thucLanh).toBe(sOct.lines.thucLanh + sNov.lines.thucLanh);
    expect(row.thuongTet).toBe(5_000_000);
    // Thuong Tet cua dot YEAR+1 khong lot vao tong hop YEAR
    const row2 = rows.find((r) => r.employeeId === e2)!;
    expect(row2.thuongTet).toBe(0);
  });

  it("Dashboard sau chốt: tổng chi phí nhân sự = tổng thu nhập + bảo hiểm công ty; biểu đồ 2 kỳ", async () => {
    const d = await getDashboard(db);
    expect(d.periodStatus).toBe("closed");
    expect(d.provisional).toBeNull();
    const slips = await getClosedSlips(db, M);
    const expected = slips.reduce((s, x) => s + x.lines.tongThuNhap + x.lines.baoHiemCty, 0);
    expect(d.latestClosed?.totalCost).toBe(expected);
    expect(d.chart).toHaveLength(2);
  });

  it("QC-L4-01: cảnh báo chênh lệch import xét đúng lần import MỚI NHẤT (cả hai chiều)", async () => {
    // Lan cu co lech, lan moi nhat khop -> canh bao KHONG chay
    await db.insert(attendanceImports).values({
      month: M, fileName: "cu.xlsx", importedBy: "quantri",
      report: { people: [{ diffs: ["Tổng NC lệch (lần cũ)"] }] },
      createdAt: "2026-11-01T01:00:00.000Z",
    });
    await db.insert(attendanceImports).values({
      month: M, fileName: "moi.xlsx", importedBy: "quantri",
      report: { people: [{ diffs: [] }] },
      createdAt: "2026-11-02T01:00:00.000Z",
    });
    let d = await getDashboard(db);
    expect(d.warnings.map((w) => w.key)).not.toContain("import_diffs");
    // Them lan moi nhat co lech -> canh bao CHAY va tro toi tab Cham cong cua thang
    await db.insert(attendanceImports).values({
      month: M, fileName: "moi-nhat.xlsx", importedBy: "quantri",
      report: { people: [{ diffs: ["Tổng NC: app tính 19 — file ghi 25"] }] },
      createdAt: "2026-11-03T01:00:00.000Z",
    });
    d = await getDashboard(db);
    const w = d.warnings.find((x) => x.key === "import_diffs");
    expect(w).toBeTruthy();
    expect(w?.href).toBe(`/attendance?month=${M}`);
  });

  it("Thiếu căn cứ bảo hiểm → cảnh báo trỏ về mục Nhân viên", async () => {
    await createEmployee(db, admin, {
      fullName: "Thiếu Căn Cứ", laborType: "van_phong", position: "truong_phong",
      payType: "luong_thang", startDate: "2026-01-01",
      monthlySalary: 12_000_000, moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    const d = await getDashboard(db);
    const w = d.warnings.find((x) => x.key === "missing_insurance");
    expect(w).toBeTruthy();
    expect(w?.href).toBe("/employees");
  });
});
