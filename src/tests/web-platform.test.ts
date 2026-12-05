import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createTestDb, createFileTestDb, type DB } from "@/lib/db";
import { createEmployee, listEmployees } from "@/server/services/employees";
import { addHoliday } from "@/server/services/regime";
import { createUser, updateUser, listUsers } from "@/server/services/users";
import { closePeriod } from "@/server/services/payroll";
import { exportBackupJson, restoreBackupJson } from "@/server/services/backup";
import { setOrgName, getOrgName } from "@/server/services/settings";
import {
  isLoginLocked, recordLoginFailure, clearLoginFailures, resetLoginGuard,
  LOGIN_MAX_FAILURES, LOGIN_LOCK_MS, LOGIN_WINDOW_MS,
} from "@/lib/login-guard";

// Lát W1 (SPEC-WEB): cac ca nen tang web thay cho ca dong bo / vai tro may /
// driver cu cua ban desktop (SPEC Muc 6 — dap so nghiep vu khong doi).
const editor = { username: "ketoan", role: "accountant" };
const viewer = { username: "anhdat", role: "admin", viewOnly: true }; // vai Quan tri nhung chi xem

let db: DB;
beforeAll(async () => { db = await createTestDb(true); }, 60000);

describe("Cong chi-xem THEO TAI KHOAN (SPEC-WEB Muc 3)", () => {
  it("tai khoan chi xem: moi thao tac ghi bi chan o tang service, ke ca vai Quan tri", async () => {
    await expect(createEmployee(db, viewer, {
      fullName: "Bị Chặn Bởi Cổng Tài Khoản", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-05-01", dailyRate: 300000, moneyEffectiveMonth: "2026-05", confirmWarnings: true,
    })).rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY", status: 403 });
    await expect(addHoliday(db, viewer, { day: "2027-02-02", name: "Lễ bị chặn" }))
      .rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY" });
    await expect(createUser(db, viewer, { username: "bi_chan", displayName: "Bị chặn", password: "password123", role: "accountant" }))
      .rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY" });
    await expect(closePeriod(db, viewer, "2026-05"))
      .rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY" });
    await expect(setOrgName(db, viewer, "Đơn vị bị chặn"))
      .rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY" });
    const file = await exportBackupJson(db, editor);
    await expect(restoreBackupJson(db, viewer, file))
      .rejects.toMatchObject({ code: "ACCOUNT_VIEW_ONLY" });
    // Du lieu khong doi sau cac lan ghi bi chan
    const rows = await listEmployees(db, { status: "tat_ca" });
    expect(rows.map((r) => r.fullName)).not.toContain("Bị Chặn Bởi Cổng Tài Khoản");
  });

  it("tai khoan chi xem van doc binh thuong; tai khoan duoc sua thi ghi binh thuong", async () => {
    const rows = await listEmployees(db, { status: "tat_ca" });
    expect(Array.isArray(rows)).toBe(true);
    const emp = await createEmployee(db, editor, {
      fullName: "Được Tạo Bởi Tài Khoản Sửa", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
      startDate: "2026-05-01", dailyRate: 300000, moneyEffectiveMonth: "2026-05", confirmWarnings: true,
    });
    expect(emp.code).toBeTruthy();
    await setOrgName(db, editor, "Công ty Kiểm Chứng W1");
    expect(await getOrgName(db)).toBe("Công ty Kiểm Chứng W1");
  });

  it("co chi-xem dat duoc khi tao tai khoan va doi duoc sau do (co nhat ky)", async () => {
    const u = await createUser(db, { username: "quantri", role: "admin" }, {
      username: "xem_thu", displayName: "Tài khoản xem thử", password: "password123", role: "admin", viewOnly: true,
    });
    expect(u.viewOnly).toBe(true);
    const u2 = await updateUser(db, { username: "quantri", role: "admin" }, u.id, { viewOnly: false });
    expect(u2.viewOnly).toBe(false);
    const all = await listUsers(db);
    expect(all.find((x) => x.username === "xem_thu")?.viewOnly).toBe(false);
  });
});

describe("Gioi han dang nhap sai — khoa tam thoi (SPEC-WEB Muc 3)", () => {
  beforeEach(() => resetLoginGuard());
  const t0 = 1_700_000_000_000;

  it("duoi nguong thi chua khoa; dung nguong thi khoa ngay", () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) recordLoginFailure("user_a", t0 + i);
    expect(isLoginLocked("user_a", t0 + LOGIN_MAX_FAILURES)).toBe(false);
    recordLoginFailure("user_a", t0 + LOGIN_MAX_FAILURES);
    expect(isLoginLocked("user_a", t0 + LOGIN_MAX_FAILURES + 1)).toBe(true);
  });

  it("het thoi gian khoa thi mo lai; dang nhap dung xoa sach bo dem", () => {
    for (let i = 0; i < LOGIN_MAX_FAILURES; i++) recordLoginFailure("user_b", t0 + i);
    const lockAt = t0 + LOGIN_MAX_FAILURES - 1;
    expect(isLoginLocked("user_b", lockAt + LOGIN_LOCK_MS - 1)).toBe(true);
    expect(isLoginLocked("user_b", lockAt + LOGIN_LOCK_MS + 1)).toBe(false);
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) recordLoginFailure("user_b", lockAt + LOGIN_LOCK_MS + 2 + i);
    clearLoginFailures("user_b");
    for (let i = 0; i < LOGIN_MAX_FAILURES - 1; i++) recordLoginFailure("user_b", lockAt + LOGIN_LOCK_MS + 100 + i);
    expect(isLoginLocked("user_b", lockAt + LOGIN_LOCK_MS + 200)).toBe(false);
  });

  it("sai rai rac ngoai cua so thi khong cong don thanh khoa; tai khoan khac khong bi anh huong", () => {
    recordLoginFailure("user_c", t0);
    recordLoginFailure("user_c", t0 + LOGIN_WINDOW_MS + 1000); // qua cua so: dem lai tu 1
    for (let i = 0; i < LOGIN_MAX_FAILURES - 2; i++) recordLoginFailure("user_c", t0 + LOGIN_WINDOW_MS + 2000 + i);
    expect(isLoginLocked("user_c", t0 + LOGIN_WINDOW_MS + 3000)).toBe(false);
    expect(isLoginLocked("user_khac", t0 + LOGIN_WINDOW_MS + 3000)).toBe(false);
  });
});

describe("Lop du lieu libSQL — mot nguon duy nhat (SPEC-WEB Muc 2)", () => {
  it("du lieu ghi qua mot ket noi van con khi mo lai cung nguon bang ket noi moi", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "payroll-libsql-"));
    const file = path.join(dir, "data.db");
    try {
      const first = await createFileTestDb(file);
      const emp = await createEmployee(first.db, editor, {
        fullName: "Nhân Viên Kiểm Nguồn Duy Nhất", laborType: "thoi_vu", position: "cong_nhan", payType: "cong_nhat",
        startDate: "2026-05-01", dailyRate: 300000, moneyEffectiveMonth: "2026-05", confirmWarnings: true,
      });
      first.close();
      const second = await createFileTestDb(file, false);
      const rows = await listEmployees(second.db, { status: "tat_ca" });
      expect(rows.map((r) => r.id)).toContain(emp.id);
      second.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
  });
});
