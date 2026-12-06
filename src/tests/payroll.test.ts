import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db";
import { createEmployee } from "@/server/services/employees";
import { ensureHolidayYear, addHoliday } from "@/server/services/regime";
import { setAttendanceCell, getAttendanceMonth } from "@/server/services/attendance";
import { setAssignment, setAmount, resolveAllowances } from "@/server/services/allowance";
import { allowanceItems, payrollSlips } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  calcSlip, calcPit, gatherInputs, computePayroll,
  addPayrollEntry, closePeriod, unclosePeriod, getPeriod, type SlipInputs,
} from "@/server/services/payroll";
import { CALC_DEFAULTS, updateCalcSettings, type CalcSettings } from "@/server/services/calc-settings";

const admin = { username: "quantri", role: "admin" };
const S: CalcSettings = CALC_DEFAULTS;

function baseInputs(over: Partial<SlipInputs>): SlipInputs {
  return {
    payType: "cong_nhat", laborType: "thoi_vu",
    monthlySalary: null, dailyRate: null, insuranceBase: null, dependentsCount: 0,
    lv: 0, P: 0, kl: 0, L: 0, otHours: 0, waitingDays: 0, nightHours: 0,
    allowances: [], bonus: 0, otherDeductions: 0, advancesTotal: 0, advanceDebtIn: 0, tetBonusInMonth: 0,
    standardWorkdays: 26, hoursPerDay: 8, otCoefficient: 1.5,
    bhxhEmp: 8, bhytEmp: 1.5, bhtnEmp: 1,
    personalDeduction: 15500000, dependentDeduction: 6200000,
    ...over,
  };
}
const meta = { employeeId: "x", code: "NVXX", fullName: "Ca Nghiệm Thu" };

describe("3 ca so nghiem thu MOI — SPEC-KHUNG-TINH-MOI Muc 7 (Thay doi so 3)", () => {
  it("Ca A — luong thang, du cong, co tang ca: thuc linh 16.761.731", () => {
    const s = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc",
      monthlySalary: 15000000, insuranceBase: 10000000, dependentsCount: 1,
      lv: 26, otHours: 10,
      allowances: [
        { code: "xang_xe", name: "Xăng xe", monthlyAmount: 1000000, group: "chiu_thue" },
        { code: "an_trua", name: "Ăn trưa", monthlyAmount: 730000, group: "khong_thue" },
      ],
    }), S);
    expect(s.lines.luongCong).toBe(15000000);
    expect(s.lines.tienTangCa).toBe(1081731);
    expect(s.lines.tangCaMienThue).toBe(360577);
    expect(s.lines.tongThuNhap).toBe(17811731);
    expect(s.lines.bhxhNld).toBe(800000);
    expect(s.lines.bhytNld).toBe(150000);
    expect(s.lines.bhtnNld).toBe(100000);
    expect(s.lines.baoHiemNld).toBe(1050000);
    expect(s.lines.thueTncn).toBe(0);
    expect(s.lines.thucLanh).toBe(16761731);
    // Phan cong ty: BH 2.150.000 + cong doan 2% x 10tr = 200.000
    expect(s.lines.baoHiemCty).toBe(2150000);
    expect(s.lines.congDoanCty).toBe(200000);
    expect(s.lines.tongChiPhiCongTy).toBe(17811731 + 2150000 + 200000);
  });

  it("Ca B — cong nhat, cho viec + truc dem, khong BH: thuc linh 11.125.000", () => {
    const s = calcSlip(meta, baseInputs({
      payType: "cong_nhat", laborType: "thoi_vu",
      dailyRate: 500000, lv: 20, P: 1, kl: 2,
      otHours: 8, waitingDays: 2, nightHours: 4,
      advancesTotal: 1000000,
    }), S);
    expect(s.lines.luongCong).toBe(10500000); // 500.000 x hl 21 (20 + phep 1)
    expect(s.lines.tienTangCa).toBe(750000);
    expect(s.lines.choViec).toBe(500000);
    expect(s.lines.trucDem).toBe(375000);
    expect(s.lines.tongThuNhap).toBe(12125000);
    expect(s.lines.insured).toBe(false);
    expect(s.lines.baoHiemNld).toBe(0);
    expect(s.lines.thueTncn).toBe(0);
    expect(s.lines.thucLanh).toBe(11125000);
  });

  it("Ca C — thue + tam ung vuot thanh no: thuc linh 0, no chuyen ky 11.040.000", () => {
    const s = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc",
      monthlySalary: 30000000, insuranceBase: 20000000, lv: 26,
      allowances: [{ code: "trach_nhiem", name: "Trách nhiệm", monthlyAmount: 2000000, group: "chiu_thue" }],
      advancesTotal: 40000000,
    }), S);
    expect(s.lines.tongThuNhap).toBe(32000000);
    expect(s.lines.baoHiemNld).toBe(2100000);
    expect(s.lines.thuNhapTinhThue).toBe(14400000);
    expect(s.lines.thueTncn).toBe(940000);
    expect(s.lines.thucLanh).toBe(0);
    expect(s.lines.tamUngNoCuoiKy).toBe(11040000);
  });

  it("bieu thue luy tien 2026 (giu nguyen): thu nhap tinh thue 20.000.000 -> thue 1.500.000", () => {
    expect(calcPit(20000000, S.brackets)).toBe(1500000);
    expect(calcPit(0, S.brackets)).toBe(0);
    expect(calcPit(10000000, S.brackets)).toBe(500000);
    expect(calcPit(14400000, S.brackets)).toBe(940000);
  });

  it("phu cap cong THANG thang, khong chia theo ngay cong (khac khung cu)", () => {
    const s = calcSlip(meta, baseInputs({
      dailyRate: 300000, lv: 13,
      allowances: [{ code: "quan_ly", name: "Quản lý", monthlyAmount: 2600000, group: "chiu_thue" }],
    }), S);
    expect(s.lines.phuCapChiuThue).toBe(2600000);
    expect(s.lines.allowances[0].monthlyAmount).toBe(2600000);
  });

  it("nghi khong luong >= 14 ngay: thang do KHONG dong bao hiem ca hai phia (ke ca cong doan)", () => {
    const s14 = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc",
      monthlySalary: 15000000, insuranceBase: 10000000, lv: 12, kl: 14,
    }), S);
    expect(s14.lines.insured).toBe(false);
    expect(s14.lines.baoHiemNld).toBe(0);
    expect(s14.lines.baoHiemCty).toBe(0);
    expect(s14.lines.congDoanCty).toBe(0);
    const s13 = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc",
      monthlySalary: 15000000, insuranceBase: 10000000, lv: 13, kl: 13,
    }), S);
    expect(s13.lines.insured).toBe(true);
    expect(s13.lines.baoHiemNld).toBe(1050000);
  });

  it("tran bao hiem tu suy tu Cai dat: 20 x luong co so 2.340.000 = 46.800.000", () => {
    const s = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc",
      monthlySalary: 9000000, insuranceBase: 60000000, lv: 26,
    }), S);
    expect(s.lines.bhxhNld).toBe(Math.round(46800000 * 0.08));
    expect(s.lines.bhtnNld).toBe(Math.round(60000000 * 0.01)); // tran BHTN 106,2tr chua cham
  });

  it("lam tron: moi dong tien tren phieu la so nguyen dong", () => {
    const s = calcSlip(meta, baseInputs({
      dailyRate: 333333, lv: 7, otHours: 3, nightHours: 2,
      allowances: [{ code: "an_trua", name: "Ăn trưa", monthlyAmount: 1000001, group: "khong_thue" }],
    }), S);
    for (const [k, v] of Object.entries(s.lines)) {
      if (k === "allowances" || k === "insured") continue;
      expect(Number.isInteger(v as number), k).toBe(true);
    }
  });
});

describe("Phan bo ngay 0 o muc dich vu — phep / khong luong (co che DNME giu nguyen)", () => {
  it("cong don du 12 ngay phep toi thang 12 -> ngay 0 vuot la khong luong (thang 12: P=1, kl=1)", async () => {
    // Nguoi vao lam 05/01/2026 (vao giua nam theo nghia sau 01/01): han muc cong don
    // 1 ngay/thang — moi thang 1 ngay 0 an phep deu; thang 12 ngay 0 thu nhat an not
    // ngay phep thu 12, ngay 0 thu hai la khong luong.
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Hết Phép", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 7800000, insuranceBase: 5000000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    const zeros = ["2026-01-06", "2026-02-02", "2026-03-02", "2026-04-01", "2026-05-04", "2026-06-01",
      "2026-07-01", "2026-08-03", "2026-09-01", "2026-10-01", "2026-11-02"];
    for (const d of zeros) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-12-01", field: "work", value: 0 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-12-02", field: "work", value: 0 });
    const gathered = await gatherInputs(db, "2026-12");
    const g = gathered.find((x) => x.emp.id === e.id)!;
    expect(g.inputs.P).toBe(1);
    expect(g.inputs.kl).toBe(1);
  }, 60000);

  it("Delta DK-1-D1 — Ca B DAU-CUOI qua phan bo: vao 05/03/2027, 3 ngay 0 trong thang vao lam -> P=1, kl=2, thuc linh 11.125.000", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Ca B Đầu Cuối", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2027-03-05", dailyRate: 500000,
      moneyEffectiveMonth: "2027-03", confirmWarnings: true,
    });
    // 20 cong: 16 ngay thuong (05–31/03, tru 24/25/26) + 4 thu bay (06/13/20/27);
    // chu nhat la ngay nghi tuan — de trong khong tinh la o chua cham.
    const workDays = ["2027-03-05", "2027-03-08", "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12",
      "2027-03-15", "2027-03-16", "2027-03-17", "2027-03-18", "2027-03-19", "2027-03-22", "2027-03-23",
      "2027-03-29", "2027-03-30", "2027-03-31", "2027-03-06", "2027-03-13", "2027-03-20", "2027-03-27"];
    for (const d of workDays) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 1 });
    for (const d of ["2027-03-24", "2027-03-25", "2027-03-26"]) {
      await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    }
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2027-03-05", field: "ot", value: 8 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2027-03-05", field: "waiting", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2027-03-12", field: "waiting", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2027-03-05", field: "night", value: 4 });
    await addPayrollEntry(db, admin, {
      month: "2027-03", employeeId: e.id, kind: "tam_ung", entryDate: "2027-03-15", amount: 1000000,
    });
    const gathered = await gatherInputs(db, "2027-03");
    const g = gathered.find((x) => x.emp.id === e.id)!;
    expect(g.inputs.lv).toBe(20);
    expect(g.inputs.P).toBe(1); // thang vao lam chi cong don 1 ngay phep
    expect(g.inputs.kl).toBe(2);
    const { slips } = await computePayroll(db, "2027-03");
    const s = slips.find((x) => x.employeeId === e.id)!;
    expect(s.lines.luongCong).toBe(10500000);
    expect(s.lines.tienTangCa).toBe(750000);
    expect(s.lines.choViec).toBe(500000);
    expect(s.lines.trucDem).toBe(375000);
    expect(s.lines.tongThuNhap).toBe(12125000);
    expect(s.lines.thucLanh).toBe(11125000);
  }, 60000);

  it("Delta DK-1-D1 — hoi quy cong don: vao thang 3, ngay 0 o thang 3 va thang 5 (thang 5 an phep toi han cong don = 3)", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Cộng Dồn", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2027-03-05", dailyRate: 500000,
      moneyEffectiveMonth: "2027-03", confirmWarnings: true,
    });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2027-03-24", field: "work", value: 0 });
    for (const d of ["2027-05-03", "2027-05-04", "2027-05-05"]) {
      await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    }
    const mar = await gatherInputs(db, "2027-03");
    const gm = mar.find((x) => x.emp.id === e.id)!;
    expect(gm.inputs.P).toBe(1);
    expect(gm.inputs.kl).toBe(0);
    const may = await gatherInputs(db, "2027-05");
    const g5 = may.find((x) => x.emp.id === e.id)!;
    expect(g5.inputs.P).toBe(2); // cong don toi thang 5 = 3 ngay, da dung 1 o thang 3
    expect(g5.inputs.kl).toBe(1);
  }, 60000);

  it("ngay 0 roi vao chu nhat hoac ngay le KHONG an vao han muc phep (Thay doi so 3)", async () => {
    const db = await createTestDb(true);
    await addHoliday(db, admin, { day: "2026-01-01", name: "Tết Dương lịch" }); // thu Nam
    const e = await createEmployee(db, admin, {
      fullName: "Người Nghỉ Lễ CN", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2025-12-01", monthlySalary: 7800000, insuranceBase: 5000000,
      moneyEffectiveMonth: "2025-12", confirmWarnings: true,
    });
    // 0 vao chu nhat 04/01 + ngay le 01/01 + 11 ngay 0 ngay thuong -> chi 11 ngay an phep
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-01-04", field: "work", value: 0 }); // chu nhat
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-01-01", field: "work", value: 0 }); // ngay le
    const zeros = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-12",
      "2026-01-13", "2026-01-14", "2026-01-15", "2026-01-16", "2026-01-19"];
    for (const d of zeros) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    // Ngay le khong di lam -> L = 1 o thang 1
    const jan = await gatherInputs(db, "2026-01");
    const gj = jan.find((x) => x.emp.id === e.id)!;
    expect(gj.inputs.L).toBe(1);
    expect(gj.inputs.P).toBe(11);
    expect(gj.inputs.kl).toBe(0);
    // Con 1 ngay phep: ngay 0 o thang 3 van la phep
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-03-02", field: "work", value: 0 });
    const mar = await gatherInputs(db, "2026-03");
    const gm = mar.find((x) => x.emp.id === e.id)!;
    expect(gm.inputs.P).toBe(1);
    expect(gm.inputs.kl).toBe(0);
  }, 60000);
});

/** Dien cong 1 cho moi ngay khong-phai-ngay-nghi-tuan cua thang (ke ca ngay tuong lai — nhap tay khong bi gioi han nhu nut dien hang loat). */
async function fillWholeMonth(db: Awaited<ReturnType<typeof createTestDb>>, employeeId: string, month: string) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (let d = 1; d <= last; d++) {
    const day = `${month}-${String(d).padStart(2, "0")}`;
    if (new Date(`${day}T00:00:00Z`).getUTCDay() === 0) continue;
    await setAttendanceCell(db, admin, { employeeId, day, field: "work", value: 1 });
  }
}

describe("Chot ky — dong bang, khoa bang cong, huy chot co ly do, no tam ung chuyen ky", () => {
  it("tron luong: chot -> phieu khong doi khi sua Cai dat; huy chot khong ly do bi tu choi; no chuyen ky sau", async () => {
    const db = await createTestDb(true);
    await ensureHolidayYear(db, admin, 2026);
    const e = await createEmployee(db, admin, {
      fullName: "Thợ Chốt Kỳ", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-01-05", dailyRate: 500000, moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    await fillWholeMonth(db, e.id, "2026-11"); // 25 ngay khong-CN x 500.000 = 12.500.000
    await addPayrollEntry(db, admin, {
      month: "2026-11", employeeId: e.id, kind: "tam_ung", entryDate: "2026-11-15", amount: 20000000,
    });
    const closed = await closePeriod(db, admin, "2026-11");
    expect(closed.closeCount).toBe(1);
    const period = await getPeriod(db, "2026-11");
    expect(period?.status).toBe("closed");
    const att = await getAttendanceMonth(db, "2026-11");
    expect(att.locked).toBe(true);
    const { slips } = await computePayroll(db, "2026-11");
    const slip = slips.find((s) => s.employeeId === e.id)!;
    expect(slip.lines.tongThuNhap).toBe(12500000);
    expect(slip.lines.thucLanh).toBe(0);
    expect(slip.lines.tamUngNoCuoiKy).toBe(7500000);
    const debt = slip.lines.tamUngNoCuoiKy;

    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-02", field: "work", value: 0 }))
      .rejects.toMatchObject({ code: "PERIOD_LOCKED" });
    // Sua Cai dat sau chot: phieu dong bang khong doi
    await updateCalcSettings(db, admin, { otCoefficient: 2 });
    const again = await computePayroll(db, "2026-11");
    expect(again.fromClosed).toBe(true);
    expect(again.slips.find((s) => s.employeeId === e.id)!.lines.tongThuNhap).toBe(12500000);
    await updateCalcSettings(db, admin, { otCoefficient: 1.5 });

    await expect(unclosePeriod(db, admin, { month: "2026-11", reason: "  " }))
      .rejects.toMatchObject({ code: "MISSING_REASON" });
    await unclosePeriod(db, admin, { month: "2026-11", reason: "Sai bảng công, cần chấm lại" });
    expect((await getPeriod(db, "2026-11"))?.status).toBe("draft");
    expect((await getAttendanceMonth(db, "2026-11")).locked).toBe(false);

    await closePeriod(db, admin, "2026-11");
    const rows = await db.select().from(payrollSlips).where(eq(payrollSlips.month, "2026-11"));
    expect(rows.filter((r) => r.status === "current")).toHaveLength(1);
    expect(rows.filter((r) => r.status === "superseded")).toHaveLength(1);
    expect(rows.find((r) => r.status === "current")!.closeCount).toBe(2);

    // Ky sau: no tam ung tu chuyen sang va tru het trong ky
    await fillWholeMonth(db, e.id, "2026-12"); // 27 ngay khong-CN x 500.000 = 13.500.000
    const dec = await computePayroll(db, "2026-12");
    const decSlip = dec.slips.find((s) => s.employeeId === e.id)!;
    expect(decSlip.lines.tamUngNoDauKy).toBe(debt);
    expect(decSlip.lines.tamUngApDung).toBe(7500000);
    expect(decSlip.lines.thucLanh).toBe(6000000);
  }, 90000);
});

describe("Phu cap — hieu luc va muc rieng (tieu chi tab Phu cap, giu nguyen)", () => {
  it("doi muc chung tu thang sau khong doi thang nay; muc rieng de len muc chung; ngung gan thi thang sau bien mat", async () => {
    const db = await createTestDb(true);
    const items = await db.select().from(allowanceItems);
    const meal = items.find((i) => i.code === "an_trua")!;
    const e = await createEmployee(db, admin, {
      fullName: "Người Phụ Cấp", laborType: "chinh_thuc", position: "ky_su", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 9000000, insuranceBase: 6000000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    await setAssignment(db, admin, { itemId: meal.id, employeeId: e.id, fromMonth: "2026-10", assigned: true });
    await setAmount(db, admin, { itemId: meal.id, employeeId: null, amount: 1300000, fromMonth: "2026-10" });
    let r = await resolveAllowances(db, e.id, "2026-11");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(1300000);
    await setAmount(db, admin, { itemId: meal.id, employeeId: null, amount: 1500000, fromMonth: "2026-12" });
    r = await resolveAllowances(db, e.id, "2026-11");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(1300000);
    r = await resolveAllowances(db, e.id, "2026-12");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(1500000);
    await setAmount(db, admin, { itemId: meal.id, employeeId: e.id, amount: 999000, fromMonth: "2026-12" });
    r = await resolveAllowances(db, e.id, "2026-12");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(999000);
    await setAssignment(db, admin, { itemId: meal.id, employeeId: e.id, fromMonth: "2027-01", assigned: false });
    r = await resolveAllowances(db, e.id, "2026-12");
    expect(r.find((a) => a.code === "an_trua")!.assigned).toBe(true);
    r = await resolveAllowances(db, e.id, "2027-01");
    expect(r.find((a) => a.code === "an_trua")!.assigned).toBe(false);
  }, 60000);
});
