import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type DB } from "@/lib/db";
import { convertLunar2Solar, solarToISO } from "@/lib/lunar";
import {
  defaultHolidaysForYear, ensureHolidayYear, listHolidays, addHoliday, removeHoliday,
} from "@/server/services/regime";

const admin = { username: "quantri", role: "admin" };
let db: DB;
beforeAll(async () => { db = await createTestDb(true); }, 60000);

describe("Lich Am Viet Nam (quy doi cho khung le)", () => {
  it("mung 1 Tet 2026 = 17/02/2026; Gio To 2026 (10/3 Am) = 26/04/2026", () => {
    expect(solarToISO(convertLunar2Solar(1, 1, 2026, false))).toBe("2026-02-17");
    expect(solarToISO(convertLunar2Solar(10, 3, 2026, false))).toBe("2026-04-26");
    expect(solarToISO(convertLunar2Solar(1, 1, 2025, false))).toBe("2025-01-29");
    expect(solarToISO(convertLunar2Solar(10, 3, 2025, false))).toBe("2025-04-07");
  });
});

describe("Gieo khung le mac dinh 11 ngay (phieu sua QC — diem 1)", () => {
  it("khung 2026: du 11 ngay, chua cac moc bat buoc cua phieu", () => {
    const frame = defaultHolidaysForYear(2026);
    expect(frame).toHaveLength(11);
    const days = frame.map((h) => h.day);
    for (const d of ["2026-01-01", "2026-04-30", "2026-05-01", "2026-09-02", "2026-02-17", "2026-04-26"]) {
      expect(days).toContain(d);
    }
    // Tet Am lich: 5 ngay lien quanh mung 1 (16/02 -> 20/02/2026)
    const tetDays = frame.filter((h) => h.name.startsWith("Tết Âm lịch")).map((h) => h.day);
    expect(tetDays).toEqual(["2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19", "2026-02-20"]);
  });

  it("nam 2026 trong -> gieo 11 ngay; mo lai khong gieo trung", async () => {
    const r1 = await ensureHolidayYear(db, admin, 2026);
    expect(r1).toEqual({ seeded: true, count: 11 });
    expect(await listHolidays(db, 2026)).toHaveLength(11);
    const r2 = await ensureHolidayYear(db, admin, 2026);
    expect(r2.seeded).toBe(false);
    expect(await listHolidays(db, 2026)).toHaveLength(11);
  });

  it("nam da co du lieu nguoi dung khai -> giu nguyen, khong gieo de", async () => {
    await addHoliday(db, admin, { day: "2027-03-08", name: "Ngày riêng của công ty" });
    const r = await ensureHolidayYear(db, admin, 2027);
    expect(r.seeded).toBe(false);
    const rows = await listHolidays(db, 2027);
    expect(rows).toHaveLength(1);
    expect(rows[0].day).toBe("2027-03-08");
  });

  it("nam da gieo roi bi xoa het -> khong gieo lai (chi gieo lan dau)", async () => {
    await ensureHolidayYear(db, admin, 2028);
    const rows = await listHolidays(db, 2028);
    expect(rows).toHaveLength(11);
    for (const h of rows) await removeHoliday(db, admin, h.id);
    expect(await listHolidays(db, 2028)).toHaveLength(0);
    const r = await ensureHolidayYear(db, admin, 2028);
    expect(r.seeded).toBe(false);
    expect(await listHolidays(db, 2028)).toHaveLength(0);
  });
});
