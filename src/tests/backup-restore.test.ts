import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type DB } from "@/lib/db";
import { createEmployee } from "@/server/services/employees";
import { setAttendanceCell, getAttendanceMonth } from "@/server/services/attendance";
import { exportBackupJson, restoreBackupJson, type BackupJsonFile } from "@/server/services/backup";
import { employees, employeeMoneyHistory, attendanceEntries } from "@/lib/db/schema";

const admin = { username: "quantri", role: "admin" };
let dbA: DB;
let exported: BackupJsonFile;
let empId = "";

beforeAll(async () => {
  dbA = await createTestDb(true);
  const e = await createEmployee(dbA, admin, {
    fullName: "Nguyễn Văn Sao", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
    startDate: "2026-01-05", monthlySalary: 7800000, insuranceBase: 5000000,
    moneyEffectiveMonth: "2026-01", confirmWarnings: true,
  });
  empId = e.id;
  await setAttendanceCell(dbA, admin, { employeeId: empId, day: "2026-11-02", field: "work", value: 1 });
  await setAttendanceCell(dbA, admin, { employeeId: empId, day: "2026-11-03", field: "work", value: 0.5 });
  await setAttendanceCell(dbA, admin, { employeeId: empId, day: "2026-11-02", field: "waiting", value: 0.5 });
  exported = await exportBackupJson(dbA, admin);
}, 60000);

describe("QC-L2-01 — Khoi phuc sao luu JSON toan ven", () => {
  it("(a) khoi phuc ban sao luu CO du lieu cham cong: du lieu sau khoi phuc khop ban xuat", async () => {
    const dbB = await createTestDb(true);
    const r = await restoreBackupJson(dbB, admin, exported);
    expect(r.tables.attendanceEntries).toBe(2); // 2 dong o: 02/11 (cong + cho viec) va 03/11
    expect(r.tables.employees).toBe(1);
    const data = await getAttendanceMonth(dbB, "2026-11");
    const row = data.rows.find((x) => x.employee.id === empId);
    expect(row).toBeTruthy();
    expect(row!.summary.totalWork).toBe(1.5);
    expect(row!.summary.waitingDays).toBe(0.5);
    const money = await dbB.select().from(employeeMoneyHistory);
    expect(money.length).toBeGreaterThan(0);
  });

  it("(b) file hong (thieu bang) -> bao loi ro, du lieu hien tai khong doi mot dong", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Trần Văn Nguyên", laborType: "chinh_thuc", position: "ky_su", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 9000000, insuranceBase: 6000000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-02", field: "work", value: 1 });
    const before = {
      emps: (await db.select().from(employees)).length,
      money: (await db.select().from(employeeMoneyHistory)).length,
      att: (await db.select().from(attendanceEntries)).length,
    };
    const broken = structuredClone(exported) as unknown as Record<string, unknown>;
    delete (broken.data as Record<string, unknown>).attendanceEntries;
    await expect(restoreBackupJson(db, admin, broken as never)).rejects.toMatchObject({ code: "INVALID_BACKUP" });
    expect((await db.select().from(employees)).length).toBe(before.emps);
    expect((await db.select().from(employeeMoneyHistory)).length).toBe(before.money);
    expect((await db.select().from(attendanceEntries)).length).toBe(before.att);
  });

  it("(b2) file hong giua giao dich (trung khoa chinh khi nap) -> quay lui toan bo, lich su muc tien con nguyen", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Lê Văn Vẹn", laborType: "chinh_thuc", position: "doi_truong", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 8500000, insuranceBase: 5500000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    const moneyBefore = (await db.select().from(employeeMoneyHistory)).length;
    expect(moneyBefore).toBeGreaterThan(0);
    // File "hop le o cua": du bang, khoa ngoai tu khop — nhung co 1 dong tham so
    // trung khoa duy nhat (paramKey + thang hieu luc) -> chet KHI DANG NAP, sau
    // khi cac lenh xoa da chay. Giao dich phai quay lui toan bo.
    const evil = structuredClone(exported);
    const rp = evil.data.regimeParameters as Record<string, unknown>[];
    rp.push({ ...rp[0] });
    await expect(restoreBackupJson(db, admin, evil)).rejects.toThrow();
    const emps = await db.select().from(employees);
    expect(emps.map((x) => x.id)).toEqual([e.id]);
    expect((await db.select().from(employeeMoneyHistory)).length).toBe(moneyBefore);
  });

  it("(b3) file co dong cham cong tro toi nhan vien khong co trong file -> chan o buoc kiem tra truoc", async () => {
    const db = await createTestDb(true);
    const evil = structuredClone(exported);
    (evil.data.attendanceEntries as Record<string, unknown>[])[0].employeeId = "khong-ton-tai";
    await expect(restoreBackupJson(db, admin, evil)).rejects.toMatchObject({ code: "INVALID_BACKUP" });
  });
});
