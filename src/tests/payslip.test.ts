import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import ExcelJS from "exceljs";
import { createTestDb, type DB } from "@/lib/db";
import { auditLogs, attendanceImports, payrollSlips } from "@/lib/db/schema";
import { buildSlipLines, type SlipDetailData } from "@/features/payslips/slip-model";
import { createEmployee } from "@/server/services/employees";
import { fillFullMonth, getAttendanceMonth, setAttendanceCell } from "@/server/services/attendance";
import { calcPit } from "@/server/services/payroll";
import { CALC_DEFAULTS } from "@/server/services/calc-settings";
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
let expectedE2TaxAfterTet = 0;

/** Dien du ca thang: nut hang loat + cham tay not o ngay thuong con trong (ngay chua toi). */
async function fillWholeMonth(month: string, employeeId: string) {
  await fillFullMonth(db, admin, { month, employeeId });
  const att = await getAttendanceMonth(db, month);
  const row = att.rows.find((r) => r.employee.id === employeeId);
  if (!row) return;
  for (const d of att.days) {
    if (d.kind !== "thuong") continue;
    if (row.entries[d.day]?.workValue === undefined || row.entries[d.day]?.workValue === null) {
      await setAttendanceCell(db, admin, { employeeId, day: d.day, field: "work", value: 1 });
    }
  }
}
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
    for (const id of [e1, e2]) await fillWholeMonth(PREV, id);
    let d = await getDashboard(db);
    expect(d.warnings.map((w) => w.key)).toContain("prev_unclosed");
    for (const id of [e1, e2]) await fillWholeMonth(M, id);
    d = await getDashboard(db);
    expect(d.provisional).not.toBeNull();
  });

  it("Thưởng Tết: thưởng trả trong tháng cộng vào thu nhập tính thuế của tháng (khung mới)", async () => {
    const before = await computePayroll(db, M);
    const sBefore = before.slips.find((s) => s.employeeId === e2)!;
    expect(sBefore.lines.thuongTetTrongThang).toBe(0);
    // Tu kiem chung bang bieu thue da khoa: thue = calcPit(thu nhap tinh thue)
    expect(sBefore.lines.thueTncn).toBe(Math.round(calcPit(sBefore.lines.thuNhapTinhThue, CALC_DEFAULTS.brackets)));
    expect(sBefore.lines.thuNhapTinhThue).toBeGreaterThan(0);

    const round = await createTetRound(db, admin, { year: YEAR + 1, payDate: `${M}-20` });
    await setTetItem(db, admin, { roundId: round.id, employeeId: e2, amount: 10_000_000 });

    const after = await computePayroll(db, M);
    const sAfter = after.slips.find((s) => s.employeeId === e2)!;
    expect(sAfter.lines.thuongTetTrongThang).toBe(10_000_000);
    // Thu nhap tinh thue tang dung 10tr; thue tang theo bieu luy tien
    expect(sAfter.lines.thuNhapTinhThue).toBe(sBefore.lines.thuNhapTinhThue + 10_000_000);
    expect(sAfter.lines.thueTncn).toBe(Math.round(calcPit(sAfter.lines.thuNhapTinhThue, CALC_DEFAULTS.brackets)));
    expect(sAfter.lines.thueTncn).toBeGreaterThan(sBefore.lines.thueTncn);
    // Thuong tra rieng: tong thu nhap khong doi, thuc lanh chi giam dung phan thue tang
    expect(sAfter.lines.tongThuNhap).toBe(sBefore.lines.tongThuNhap);
    expect(sAfter.lines.thucLanh).toBe(sBefore.lines.thucLanh - (sAfter.lines.thueTncn - sBefore.lines.thueTncn));
    expectedE2TaxAfterTet = sAfter.lines.thueTncn;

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
    expect(e2Slip.lines.thueTncn).toBe(expectedE2TaxAfterTet); // thue co thuong Tet da dong bang cung phieu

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

  it("Dashboard sau chốt: tổng chi phí nhân sự = tổng thu nhập + BH công ty + công đoàn; biểu đồ 2 kỳ", async () => {
    const d = await getDashboard(db);
    expect(d.periodStatus).toBe("closed");
    expect(d.provisional).toBeNull();
    const slips = await getClosedSlips(db, M);
    const expected = slips.reduce((s, x) => s + x.lines.tongThuNhap + x.lines.baoHiemCty + x.lines.congDoanCty, 0);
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

describe("Delta DK-2-D1 — phieu dong bang DINH DANG KHUNG CU doc duoc o ca hai be mat", () => {
  it("Bang luong + phieu: so dung gia tri dong bang, khong NaN/undefined, khong cau sai su that", async () => {
    const db2 = await createTestDb(true);
    const e = await createEmployee(db2, admin, {
      fullName: "Người Phiếu Cũ", laborType: "chinh_thuc", position: "ky_su", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 15000000, insuranceBase: 10000000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    // Fixture phieu khung cu (truoc Thay doi so 3) — so doi chieu theo phan quyet QC:
    // luong chinh 16.153.846 · BH NLD 1.050.000 · BH cong ty 2.150.000 · thuc linh 7.187.711
    const legacySlip = {
      employeeId: e.id, code: "NV01", fullName: "Người Phiếu Cũ",
      payType: "luong_thang", laborType: "chinh_thuc",
      inputs: {
        payType: "luong_thang", laborType: "chinh_thuc",
        monthlySalary: 15000000, dailyRate: null, insuranceBase: 10000000, dependentsCount: 0,
        W: 24, S: 2, H: 0, P: 0, U: 0, halfShortfall: 0, paidHolidaysNotWorked: 0,
        otNormal: 3, otSunday: 0, otHoliday: 0, waitingDays: 0, nightHours: 0,
        allowances: [
          { code: "an_trua", name: "Ăn trưa", monthlyAmount: 1300000, taxable: true, mealCapApplies: true, inInsuranceBase: false },
          { code: "quan_ly", name: "Quản lý", monthlyAmount: 2600000, taxable: true, mealCapApplies: false, inInsuranceBase: false },
        ],
        tetBonusInMonth: 0,
      },
      lines: {
        congChinh: 15000000, tienPhep: 0, tienLeKhongDiLam: 0, congThemChuNhat: 1153846, congThemLe: 0,
        luongChinh: 16153846, tangCa: 282692, choViec: 0, trucDem: 0,
        allowances: [
          { code: "an_trua", name: "Ăn trưa", monthlyAmount: 1300000, amount: 1350000 },
          { code: "quan_ly", name: "Quản lý", monthlyAmount: 2600000, amount: 2700000 },
        ],
        phuCapTong: 4050000, thuong: 0, tongThuNhap: 20486538,
        bhxhNld: 800000, bhytNld: 150000, bhtnNld: 100000, baoHiemNld: 1050000,
        bhxhCty: 1750000, bhytCty: 300000, bhtnCty: 100000, baoHiemCty: 2150000,
        thueTncn: 88500, tamUngNoDauKy: 0, tamUngKyNay: 30000000, tamUngApDung: 12160327,
        thuongTetTrongThang: 0, khauTruKhac: 0, thucLanh: 7187711, tamUngNoCuoiKy: 17839673,
      },
    };
    await db2.insert(payrollSlips).values({
      month: "2026-11", employeeId: e.id, closeCount: 1, status: "current",
      data: legacySlip as never,
    });

    // --- Be mat 1: cot Bang luong (doc qua getClosedSlips) ---
    const slips = await getClosedSlips(db2, "2026-11");
    expect(slips).toHaveLength(1);
    const s = slips[0];
    expect(s.lines.luongCong).toBe(16153846);
    expect(s.lines.phuCapChiuThue + s.lines.phuCapKhongThue).toBe(4050000);
    expect(s.lines.tienTangCa).toBe(282692);
    expect(s.lines.baoHiemNld).toBe(1050000);
    expect(s.lines.thueTncn).toBe(88500);
    expect(s.lines.tamUngApDung).toBe(12160327);
    expect(s.lines.thucLanh).toBe(7187711);
    for (const [k, v] of Object.entries(s.lines)) {
      if (typeof v === "number") expect(Number.isFinite(v), `lines.${k}`).toBe(true);
    }

    // --- Be mat 2: phieu (mo hinh hien thi) ---
    const detail = await viewSlipDetail(db2, admin, { month: "2026-11", employeeId: e.id, orgName: "" });
    const doc = buildSlipLines(detail as unknown as SlipDetailData, "2026-11");
    const flat = JSON.stringify(doc);
    expect(flat).not.toContain("NaN");
    expect(flat).not.toContain("undefined");
    expect(flat).not.toContain("không đóng bảo hiểm");
    const rowOf = (label: string) => doc.find((x) => x.kind === "row" && x.label === label) as { amount: number } | undefined;
    expect(rowOf("BHXH")?.amount).toBe(800000);
    expect(rowOf("BHYT (doanh nghiệp)")?.amount).toBe(300000);
    const net = doc.find((x) => x.kind === "total" && x.label.startsWith("THỰC LĨNH")) as { amount: number };
    expect(net.amount).toBe(7187711);
    const tiles = doc.find((x) => x.kind === "tiles") as { items: { label: string; value: string }[] };
    expect(tiles.items.find((i) => i.label === "Công hưởng lương")?.value).toBe("26");
    // Khung cu khong co du lieu khung thue + dong cong doan: khong in hai muc do
    expect(doc.some((x) => x.kind === "section" && x.text === "Cách tính thuế")).toBe(false);
    expect(rowOf("Kinh phí công đoàn")).toBeUndefined();
  }, 60000);
});
