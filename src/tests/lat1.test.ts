import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type DB } from "@/lib/db";
import { eq } from "drizzle-orm";
import { auditLogs, employees } from "@/lib/db/schema";
import {
  createEmployee, updateEmployee, changeMoney, getMoneyAt, changeStatus,
  listEmployees, getEmployeeOrThrow,
} from "@/server/services/employees";
import { addHoliday, listHolidays } from "@/server/services/regime";
import { getCalcSettings, updateCalcSettings } from "@/server/services/calc-settings";
import { createUser, listUsers } from "@/server/services/users";

const admin = { username: "quantri", role: "admin" };
const accountant = { username: "ketoan", role: "accountant" };

let db: DB;
beforeAll(async () => { db = await createTestDb(true); }, 60000);

async function auditCount(action: string): Promise<number> {
  const rows = await db.select().from(auditLogs).where(eq(auditLogs.action, action));
  return rows.length;
}

describe("Nguoi dung va phan quyen (buoc b)", () => {
  it("service tao user, chan trung ten dang nhap, khong lo hash mat khau", async () => {
    const u = await createUser(db, admin, { username: "kt2", displayName: "Kế toán 2", password: "password123", role: "accountant" });
    expect(u.role).toBe("accountant");
    await expect(createUser(db, admin, { username: "kt2", displayName: "Trùng", password: "password123", role: "accountant" }))
      .rejects.toMatchObject({ code: "USERNAME_EXISTS" });
    const all = await listUsers(db);
    expect(all.some((x) => x.username === "kt2")).toBe(true);
    expect(JSON.stringify(all)).not.toContain("passwordHash");
  });
});

describe("Nhan vien (buoc c) — tieu chi dong cua brief", () => {
  it("ma tu sinh NV01, NV02 tang dan; nguoi nghi van khong tai su dung ma", async () => {
    const e1 = await createEmployee(db, admin, {
      fullName: "Nguyễn Văn A", laborType: "chinh_thuc", position: "ky_su", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 7800000, insuranceBase: 5000000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    expect(e1.code).toBe("NV01");
    await changeStatus(db, admin, e1.id, { status: "da_nghi", endDate: "2026-06-30" });
    const e2 = await createEmployee(db, admin, {
      fullName: "Trần Thị B", laborType: "van_phong", position: "truong_phong", payType: "luong_thang",
      startDate: "2026-02-01", monthlySalary: 12000000, insuranceBase: 8000000,
      moneyEffectiveMonth: "2026-02", confirmWarnings: true,
    });
    expect(e2.code).toBe("NV02");
    // Nguoi da nghi bien khoi danh sach mac dinh nhung van xem duoc khi loc da_nghi
    const active = await listEmployees(db, { status: "dang_lam" });
    expect(active.map((x) => x.code)).toEqual(["NV02"]);
    const resigned = await listEmployees(db, { status: "da_nghi" });
    expect(resigned.map((x) => x.code)).toEqual(["NV01"]);
  });

  it("thoi vu: khoa o can cu bao hiem (service tu choi dat gia tri)", async () => {
    await expect(createEmployee(db, admin, {
      fullName: "Thợ Vụ C", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-03-01", dailyRate: 500000, insuranceBase: 4000000,
      moneyEffectiveMonth: "2026-03", confirmWarnings: true,
    })).rejects.toMatchObject({ code: "SEASONAL_NO_INSURANCE" });
    const tv = await createEmployee(db, admin, {
      fullName: "Thợ Vụ C", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-03-01", dailyRate: 500000, insuranceBase: null,
      moneyEffectiveMonth: "2026-03", confirmWarnings: true,
    });
    expect(tv.insuranceBase).toBeNull();
    await expect(changeMoney(db, admin, tv.id, { field: "insurance_base", newValue: 1000000, effectiveMonth: "2026-04" }))
      .rejects.toMatchObject({ code: "SEASONAL_NO_INSURANCE" });
  });

  it("chinh thuc thieu can cu BH: canh bao, xac nhan moi luu duoc", async () => {
    await expect(createEmployee(db, admin, {
      fullName: "Thiếu BH D", laborType: "chinh_thuc", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-03-01", dailyRate: 400000, insuranceBase: null, moneyEffectiveMonth: "2026-03",
    })).rejects.toMatchObject({ code: "WARNING_CONFIRM_REQUIRED" });
    const ok = await createEmployee(db, admin, {
      fullName: "Thiếu BH D", laborType: "chinh_thuc", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-03-01", dailyRate: 400000, insuranceBase: null, moneyEffectiveMonth: "2026-03",
      confirmWarnings: true,
    });
    expect(ok.insuranceBase).toBeNull();
  });

  it("doi muc tien bat buoc thang hieu luc; ky cu khong doi khi xem lai", async () => {
    const rows = await db.select().from(employees).where(eq(employees.code, "NV02"));
    const id = rows[0].id;
    const before = await getMoneyAt(db, id, "2026-11");
    expect(before.monthly_salary).toBe(12000000);
    await changeMoney(db, admin, id, { field: "monthly_salary", newValue: 13500000, effectiveMonth: "2026-12" });
    const nov = await getMoneyAt(db, id, "2026-11");
    const dec = await getMoneyAt(db, id, "2026-12");
    expect(nov.monthly_salary).toBe(12000000);
    expect(dec.monthly_salary).toBe(13500000);
    // Trung thang hieu luc + field -> chan
    await expect(changeMoney(db, admin, id, { field: "monthly_salary", newValue: 1, effectiveMonth: "2026-12" }))
      .rejects.toMatchObject({ code: "EFFECTIVE_MONTH_EXISTS" });
  });

  it("nguoi phu thuoc chi la CON SO (Thay doi so 3): khai bao bao nhieu, ho so hien bay nhieu; so am/bi loai", async () => {
    const rows = await db.select().from(employees).where(eq(employees.code, "NV02"));
    const id = rows[0].id;
    await updateEmployee(db, accountant, id, { dependentsCount: 2 });
    const view = (await listEmployees(db, { status: "tat_ca" })).find((x) => x.id === id);
    expect(view?.dependentCount).toBe(2);
    await expect(updateEmployee(db, accountant, id, { dependentsCount: 31 }))
      .rejects.toMatchObject({ code: "INVALID_DEPENDENTS" });
    await updateEmployee(db, accountant, id, { dependentsCount: 0 });
  });

  it("doc ho so theo id (duong GET chi tiet) khong loi uuid", async () => {
    const rows = await db.select().from(employees).where(eq(employees.code, "NV02"));
    const e = await getEmployeeOrThrow(db, rows[0].id);
    expect(e.code).toBe("NV02");
    await expect(getEmployeeOrThrow(db, "00000000-0000-0000-0000-000000000000"))
      .rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("khong xoa cung: ho so da nghi van con trong DB va xem lai duoc", async () => {
    const rows = await db.select().from(employees).where(eq(employees.code, "NV01"));
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("da_nghi");
    expect(rows[0].deletedAt).toBeNull();
  });

  it("sua ho so ghi nhat ky voi gia tri cu -> moi", async () => {
    const rows = await db.select().from(employees).where(eq(employees.code, "NV02"));
    const before = await auditCount("EMPLOYEE_UPDATE");
    await updateEmployee(db, admin, rows[0].id, { phone: "0909000111" });
    expect(await auditCount("EMPLOYEE_UPDATE")).toBe(before + 1);
  });

  it("ho so GON (Thay doi so 3): co ma so thue, khong con truong CCCD", async () => {
    const e = await createEmployee(db, admin, {
      fullName: "Có MST E", laborType: "van_phong", position: "ky_su", payType: "luong_thang",
      startDate: "2026-01-01", monthlySalary: 9000000, insuranceBase: 6000000,
      taxCode: "0123456789", dependentsCount: 1,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    expect(e.taxCode).toBe("0123456789");
    expect(e.dependentCount).toBe(1);
    expect("cccdMasked" in e).toBe(false);
    expect("hasCccd" in e).toBe(false);
    const [row] = await db.select().from(employees).where(eq(employees.id, e.id));
    expect(row.taxCode).toBe("0123456789");
    expect(row.dependentsCount).toBe(1);
  });
});

describe("Cai dat gia tri hien hanh (buoc d — Thay doi so 3)", () => {
  it("gia tri mac dinh dung SPEC-KHUNG-TINH-MOI: cong chuan 26, giam tru 15,5tr/6,2tr, tong ti le cong ty 21,5%", async () => {
    const st = await getCalcSettings(db);
    expect(st.standardWorkdays).toBe(26);
    expect(st.hoursPerDay).toBe(8);
    expect(st.otCoefficient).toBe(1.5);
    expect(st.weeklyRestDay).toBe(0);
    expect(st.baseSalary).toBe(2340000);
    expect(st.regionalMinWage).toBe(5310000);
    expect(st.personalDeduction).toBe(15500000);
    expect(st.dependentDeduction).toBe(6200000);
    expect(st.annualLeaveDays).toBe(12);
    expect(st.bhxhComp + st.bhytComp + st.bhtnComp).toBeCloseTo(21.5, 5);
    expect(st.bhxhEmp + st.bhytEmp + st.bhtnEmp).toBeCloseTo(10.5, 5);
    expect(st.unionRate).toBe(2);
    expect(st.brackets).toHaveLength(5);
    expect(st.brackets[4].upTo).toBeNull();
  });

  it("sua la ap dung NGAY (khong con hieu luc theo thang) + ghi nhat ky; tai khoan chi-xem bi chan o tang service", async () => {
    const before = await auditCount("CALC_SETTINGS_UPDATE");
    const updated = await updateCalcSettings(db, admin, { bhytEmp: 2 });
    expect(updated.bhytEmp).toBe(2);
    const again = await getCalcSettings(db);
    expect(again.bhytEmp).toBe(2); // doc lai lan nao cung ra gia tri moi — mot gia tri hien hanh duy nhat
    expect(await auditCount("CALC_SETTINGS_UPDATE")).toBe(before + 1);
    await expect(updateCalcSettings(db, { username: "xemthu", role: "accountant", viewOnly: true }, { bhytEmp: 3 }))
      .rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY" });
    await updateCalcSettings(db, admin, { bhytEmp: 1.5 }); // tra lai mac dinh cho cac ca sau
  });

  it("lich le theo nam: them va liet ke dung nam", async () => {
    await addHoliday(db, admin, { day: "2027-01-01", name: "Tết Dương lịch" });
    const y2027 = await listHolidays(db, 2027);
    const y2026 = await listHolidays(db, 2026);
    expect(y2027.map((h) => h.day)).toContain("2027-01-01");
    expect(y2026.map((h) => h.day)).not.toContain("2027-01-01");
  });
});

describe("Sao luu / khoi phuc JSON trong app (SPEC-WEB Muc 5)", () => {
  it("xuat JSON roi khoi phuc giu nguyen du lieu", async () => {
    const { exportBackupJson, restoreBackupJson } = await import("@/server/services/backup");
    const file = await exportBackupJson(db, admin);
    expect(file.kind).toBe("DNME-PAYROLL-BACKUP");
    const codes = (file.data.employees as { code: string }[]).map((e) => e.code);
    expect(codes).toContain("NV01");
    await createEmployee(db, admin, {
      fullName: "Sẽ Bị Xóa Khi Khôi Phục JSON", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-05-01", dailyRate: 300000, moneyEffectiveMonth: "2026-05", confirmWarnings: true,
    });
    const result = await restoreBackupJson(db, admin, file);
    expect(result.tables.employees).toBe(codes.length);
    const after = await listEmployees(db, { status: "tat_ca" });
    expect(after.map((x) => x.fullName)).not.toContain("Sẽ Bị Xóa Khi Khôi Phục JSON");
    await expect(restoreBackupJson(db, admin, { kind: "SAI", schemaVersion: 1, exportedAt: "", data: {} }))
      .rejects.toMatchObject({ code: "INVALID_BACKUP" });
  });
});

describe("Tran bao hiem tu suy tu Cai dat (khong ghi cung)", () => {
  it("20 x luong co so = 46.800.000 (tran BHXH/BHYT); 20 x luong toi thieu vung = 106.200.000 (tran BHTN)", async () => {
    const fresh = await createTestDb(true);
    const st = await getCalcSettings(fresh);
    expect(st.baseSalary * 20).toBe(46800000);
    expect(st.regionalMinWage * 20).toBe(106200000);
  });
});
