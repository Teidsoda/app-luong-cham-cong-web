import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db";
import { createEmployee } from "@/server/services/employees";
import { ensureHolidayYear } from "@/server/services/regime";
import { setAttendanceCell, fillFullMonth, getAttendanceMonth } from "@/server/services/attendance";
import { setAssignment, setAmount, resolveAllowances } from "@/server/services/allowance";
import { allowanceItems, payrollSlips } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import {
  calcSlip, calcPit, loadParams, gatherInputs, computePayroll,
  addPayrollEntry, closePeriod, unclosePeriod, getPeriod, type PayrollParams, type SlipInputs,
} from "@/server/services/payroll";

const admin = { username: "quantri", role: "admin" };
let P: PayrollParams;

function baseInputs(over: Partial<SlipInputs>): SlipInputs {
  return {
    payType: "cong_nhat", laborType: "thoi_vu",
    monthlySalary: null, dailyRate: null, insuranceBase: null, dependentsCount: 0,
    W: 0, S: 0, H: 0, P: 0, U: 0, halfShortfall: 0, paidHolidaysNotWorked: 0,
    otNormal: 0, otSunday: 0, otHoliday: 0, waitingDays: 0, nightHours: 0,
    allowances: [], bonus: 0, otherDeductions: 0, advancesTotal: 0, advanceDebtIn: 0, tetBonusInMonth: 0,
    ...over,
  };
}
const meta = { employeeId: "x", code: "NVXX", fullName: "Ca Khoa" };

beforeAll(async () => {
  const db = await createTestDb(true);
  const r = await loadParams(db, "2026-11");
  expect(r.missing).toEqual([]);
  P = r.params!;
}, 60000);

describe("7 ca so khoa — CHI-TIET-TAB-TINH-LUONG Muc 4", () => {
  it("ca 1 — cong nhat: don gia 500.000, W=20, S=2, P=1 -> luong chinh + phep = 12.500.000", () => {
    const s = calcSlip(meta, baseInputs({ dailyRate: 500000, W: 20, S: 2, P: 1 }), P);
    expect(s.lines.congChinh).toBe(20 * 500000 + 2 * 1000000);
    expect(s.lines.tienPhep).toBe(500000);
    expect(s.lines.congChinh + s.lines.tienPhep).toBe(12500000);
  });

  it("ca 2 — luong thang 7.800.000, U=1 -> 7.500.000; thang du cong -> du 7.800.000", () => {
    const s1 = calcSlip(meta, baseInputs({ payType: "luong_thang", monthlySalary: 7800000, U: 1 }), P);
    expect(s1.lines.congChinh).toBe(7500000);
    const s2 = calcSlip(meta, baseInputs({ payType: "luong_thang", monthlySalary: 7800000 }), P);
    expect(s2.lines.congChinh).toBe(7800000);
    // nua cong: thieu 0,5 ngay -> tru 150.000
    const s3 = calcSlip(meta, baseInputs({ payType: "luong_thang", monthlySalary: 7800000, halfShortfall: 0.5 }), P);
    expect(s3.lines.congChinh).toBe(7650000);
  });

  it("ca 3 — tang ca: don gia gio 100.000, 4h thuong + 2h chu nhat -> 1.000.000", () => {
    const s = calcSlip(meta, baseInputs({ dailyRate: 800000, otNormal: 4, otSunday: 2 }), P);
    expect(s.lines.tangCa).toBe(1000000);
  });

  it("ca 4 — truc dem 10 gio (luong ngay 800.000) -> 1.500.000; cho viec 2 ngay -> 800.000", () => {
    const s = calcSlip(meta, baseInputs({ dailyRate: 800000, nightHours: 10, waitingDays: 2 }), P);
    expect(s.lines.trucDem).toBe(1500000);
    expect(s.lines.choViec).toBe(800000);
  });

  it("ca 5 — thue 2026: thu nhap tinh thue 20.000.000 -> thue 1.500.000", () => {
    expect(calcPit(20000000, P.brackets)).toBe(1500000);
    expect(calcPit(0, P.brackets)).toBe(0);
    expect(calcPit(10000000, P.brackets)).toBe(500000);
  });

  it("ca 7 (ham tinh) — cong nhat nghi le: khong di lam -> +500.000 tien le; di lam -> x300% va khong cong tien le", () => {
    const off = calcSlip(meta, baseInputs({ dailyRate: 500000, paidHolidaysNotWorked: 1 }), P);
    expect(off.lines.tienLeKhongDiLam).toBe(500000);
    const on = calcSlip(meta, baseInputs({ dailyRate: 500000, H: 1 }), P);
    expect(on.lines.congChinh).toBe(1500000);
    expect(on.lines.tienLeKhongDiLam).toBe(0);
  });

  it("ca tam ung vuot (ham tinh): sau tru 5.000.000, ung 6.000.000 -> thuc lanh 0, no 1.000.000", () => {
    const s = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "thoi_vu", monthlySalary: 5000000, advancesTotal: 6000000,
    }), P);
    expect(s.lines.tongThuNhap - s.lines.baoHiemNld - s.lines.thueTncn).toBe(5000000);
    expect(s.lines.thucLanh).toBe(0);
    expect(s.lines.tamUngNoCuoiKy).toBe(1000000);
  });

  it("lam tron: moi dong tien tren phieu la so nguyen dong", () => {
    const s = calcSlip(meta, baseInputs({
      dailyRate: 333333, W: 7, S: 1, otNormal: 3, nightHours: 2,
      allowances: [{ code: "an_trua", name: "Ăn trưa", monthlyAmount: 1000001, taxable: true, mealCapApplies: true, inInsuranceBase: false }],
    }), P);
    for (const [k, v] of Object.entries(s.lines)) {
      if (k === "allowances") continue;
      expect(Number.isInteger(v as number), k).toBe(true);
    }
    expect(s.lines.allowances[0].amount).toBe(Math.round(1000001 / 26 * 8));
  });

  it("bao hiem: can cu 5.000.000 -> NLD 525.000 (400k+75k+50k), cong ty 1.075.000; tran tu suy", () => {
    const s = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc", monthlySalary: 9000000, insuranceBase: 5000000,
    }), P);
    expect(s.lines.bhxhNld).toBe(400000);
    expect(s.lines.bhytNld).toBe(75000);
    expect(s.lines.bhtnNld).toBe(50000);
    expect(s.lines.baoHiemNld).toBe(525000);
    expect(s.lines.baoHiemCty).toBe(1075000);
    // Tran BHXH/BHYT thang 11/2026 = 20 x 2.530.000 = 50.600.000
    const capped = calcSlip(meta, baseInputs({
      payType: "luong_thang", laborType: "chinh_thuc", monthlySalary: 9000000, insuranceBase: 60000000,
    }), P);
    expect(capped.lines.bhxhNld).toBe(Math.round(50600000 * 0.08));
  });

  it("phu cap chia ngay (ca khoa tab Phu cap): an trua 1.300.000, 20 cong -> 1.000.000; 26 cong -> du 1.300.000; quan ly 2.600.000, 13 cong -> 1.300.000", () => {
    const meal = { code: "an_trua", name: "Ăn trưa", monthlyAmount: 1300000, taxable: true, mealCapApplies: true, inInsuranceBase: false };
    const s20 = calcSlip(meta, baseInputs({ dailyRate: 300000, W: 20, allowances: [meal] }), P);
    expect(s20.lines.allowances[0].amount).toBe(1000000);
    const s26 = calcSlip(meta, baseInputs({ dailyRate: 300000, W: 26, allowances: [meal] }), P);
    expect(s26.lines.allowances[0].amount).toBe(1300000);
    const mgmt = { code: "quan_ly", name: "Quản lý", monthlyAmount: 2600000, taxable: true, mealCapApplies: false, inInsuranceBase: false };
    const s13 = calcSlip(meta, baseInputs({ dailyRate: 300000, W: 13, allowances: [mgmt] }), P);
    expect(s13.lines.allowances[0].amount).toBe(1300000);
  });
});

describe("Ca 6 — phep cong don nam o muc dich vu", () => {
  it("dung het 12 ngay phep o cac thang truoc -> ngay 0 thang nay la khong luong (U=1, P=0)", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Hết Phép", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 7800000, insuranceBase: 5000000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    // 12 ngay 0 tren ngay thuong cua thang 1 + 2/2026
    const zeros = ["2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-12", "2026-01-13",
      "2026-01-14", "2026-01-15", "2026-01-16", "2026-01-19", "2026-02-02", "2026-02-03"];
    for (const d of zeros) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-03-02", field: "work", value: 0 });
    const gathered = await gatherInputs(db, "2026-03");
    const g = gathered.find((x) => x.emp.id === e.id)!;
    expect(g.inputs.P).toBe(0);
    expect(g.inputs.U).toBe(1);
  }, 60000);
});

describe("Chot ky — dong bang, khoa bang cong, huy chot co ly do, tam ung no chuyen ky", () => {
  it("tron luong: chot -> phieu khong doi khi sua nguon; huy chot khong ly do bi tu choi; co ly do thi mo lai + nhat ky", async () => {
    const db = await createTestDb(true);
    await ensureHolidayYear(db, admin, 2026);
    const e = await createEmployee(db, admin, {
      fullName: "Thợ Chốt Kỳ", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-01-05", dailyRate: 500000, moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    await fillFullMonth(db, admin, { month: "2026-11", employeeId: e.id });
    // Ung vuot: 20.000.000 trong khi thu nhap thang ~ 25 ngay x 500k = 12.500.000
    await addPayrollEntry(db, admin, {
      month: "2026-11", employeeId: e.id, kind: "tam_ung", entryDate: "2026-11-15", amount: 20000000,
    });
    const closed = await closePeriod(db, admin, "2026-11");
    expect(closed.closeCount).toBe(1);
    const period = await getPeriod(db, "2026-11");
    expect(period?.status).toBe("closed");
    // Bang cong bi khoa boi chot ky
    const att = await getAttendanceMonth(db, "2026-11");
    expect(att.locked).toBe(true);
    const { slips } = await computePayroll(db, "2026-11");
    const slip = slips.find((s) => s.employeeId === e.id)!;
    expect(slip.lines.thucLanh).toBe(0);
    expect(slip.lines.tamUngNoCuoiKy).toBeGreaterThan(0);
    const debt = slip.lines.tamUngNoCuoiKy;
    const netBefore = slip.lines.tongThuNhap;

    // Sua nguon sau chot: bang cong da khoa (khong sua duoc), doi tham so che do -> phieu van nguyen
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-02", field: "work", value: 0 }))
      .rejects.toMatchObject({ code: "PERIOD_LOCKED" });
    const again = await computePayroll(db, "2026-11");
    expect(again.fromClosed).toBe(true);
    expect(again.slips.find((s) => s.employeeId === e.id)!.lines.tongThuNhap).toBe(netBefore);

    // Huy chot khong ly do -> tu choi; co ly do -> mo lai
    await expect(unclosePeriod(db, admin, { month: "2026-11", reason: "  " }))
      .rejects.toMatchObject({ code: "MISSING_REASON" });
    await unclosePeriod(db, admin, { month: "2026-11", reason: "Sai bảng công, cần chấm lại" });
    expect((await getPeriod(db, "2026-11"))?.status).toBe("draft");
    expect((await getAttendanceMonth(db, "2026-11")).locked).toBe(false);

    // Chot lai lan 2: phieu cu bi thay the (superseded), phieu moi mang so lan chot 2
    await closePeriod(db, admin, "2026-11");
    const rows = await db.select().from(payrollSlips).where(eq(payrollSlips.month, "2026-11"));
    expect(rows.filter((r) => r.status === "current")).toHaveLength(1);
    expect(rows.filter((r) => r.status === "superseded")).toHaveLength(1);
    expect(rows.find((r) => r.status === "current")!.closeCount).toBe(2);

    // Ky sau: no tam ung tu chuyen sang tru tiep
    await fillFullMonth(db, admin, { month: "2026-12", employeeId: e.id });
    const dec = await computePayroll(db, "2026-12");
    const decSlip = dec.slips.find((s) => s.employeeId === e.id)!;
    expect(decSlip.lines.tamUngNoDauKy).toBe(debt);
    expect(decSlip.lines.tamUngApDung).toBeGreaterThan(0);
  }, 90000);
});

describe("Phu cap — hieu luc va muc rieng (tieu chi tab Phu cap)", () => {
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
    // Doi muc chung hieu luc tu 2026-12: thang 11 khong doi
    await setAmount(db, admin, { itemId: meal.id, employeeId: null, amount: 1500000, fromMonth: "2026-12" });
    r = await resolveAllowances(db, e.id, "2026-11");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(1300000);
    r = await resolveAllowances(db, e.id, "2026-12");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(1500000);
    // Muc rieng de len muc chung
    await setAmount(db, admin, { itemId: meal.id, employeeId: e.id, amount: 999000, fromMonth: "2026-12" });
    r = await resolveAllowances(db, e.id, "2026-12");
    expect(r.find((a) => a.code === "an_trua")!.monthlyAmount).toBe(999000);
    // Ngung gan tu 2027-01: thang 12 van con, thang 1 bien mat
    await setAssignment(db, admin, { itemId: meal.id, employeeId: e.id, fromMonth: "2027-01", assigned: false });
    r = await resolveAllowances(db, e.id, "2026-12");
    expect(r.find((a) => a.code === "an_trua")!.assigned).toBe(true);
    r = await resolveAllowances(db, e.id, "2027-01");
    expect(r.find((a) => a.code === "an_trua")!.assigned).toBe(false);
  }, 60000);
});
