import { asc, eq } from "drizzle-orm";
import { assertWritable } from "@/server/write-gate";
import type { DB } from "@/lib/db";
import { holidays, auditLogs } from "@/lib/db/schema";
import { convertLunar2Solar, convertSolar2Lunar, solarToISO, addDaysISO } from "@/lib/lunar";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { currentMonth } from "@/lib/labels";

/**
 * File nay chi con LICH LE (Thay doi so 3): tham so tinh luong da chuyen sang
 * "Cai dat gia tri hien hanh" o services/calc-settings.ts; bang
 * regime_parameters cu giu nguyen trong DB lam ho so lich su, khong con doc.
 */

/**
 * Khung le mac dinh 11 ngay theo Dieu 112 BLLD 2019 (CHI-TIET-TAB-CHE-DO):
 * Tet Duong lich 1 · Tet Am lich 5 · Gio To 1 · 30/4 1 · 1/5 1 · Quoc khanh 2.
 * Ngay Am lich quy doi bang lich Am Viet Nam (mui gio 7) cho dung nam do;
 * moi ngay deu la tham so thuong — sua/xoa/them duoc.
 */
export function defaultHolidaysForYear(year: number): { day: string; name: string }[] {
  const out: { day: string; name: string }[] = [];
  const iso = (m: number, d: number) => `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  out.push({ day: iso(1, 1), name: "Tết Dương lịch" });
  // Tet Am lich: 5 ngay lien quanh mung 1 — ngay truoc mung 1 (29 hoac 30 Tet) den mung 4
  const tet = solarToISO(convertLunar2Solar(1, 1, year, false));
  for (let off = -1; off <= 3; off++) {
    const day = addDaysISO(tet, off);
    if (off === -1) {
      const [y, m, d] = day.split("-").map(Number);
      const lunar = convertSolar2Lunar(d, m, y);
      out.push({ day, name: `Tết Âm lịch (${lunar.day} Tết)` });
    } else {
      out.push({ day, name: `Tết Âm lịch (Mùng ${off + 1})` });
    }
  }
  // Gio To Hung Vuong: 10/3 Am lich
  out.push({ day: solarToISO(convertLunar2Solar(10, 3, year, false)), name: "Giỗ Tổ Hùng Vương" });
  out.push({ day: iso(4, 30), name: "Ngày Giải phóng miền Nam (30/4)" });
  out.push({ day: iso(5, 1), name: "Quốc tế Lao động (1/5)" });
  out.push({ day: iso(9, 1), name: "Quốc khánh (ngày liền trước 2/9)" });
  out.push({ day: iso(9, 2), name: "Quốc khánh (2/9)" });
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * Gieo khung le mac dinh khi mot nam CHUA co ngay le nao va duoc mo/tao LAN DAU.
 * Khong bao gio gieo de nam da co du lieu; nam da tung gieo roi bi xoa het cung
 * khong gieo lai (phan biet qua nhat ky HOLIDAY_SEED_DEFAULT). May xem khong
 * gieo (chi nhan file da gieo qua dong bo keo ve).
 */
export async function ensureHolidayYear(db: DB, actor: Actor, year: number): Promise<{ seeded: boolean; count: number }> {
  const [any] = await db.select({ id: holidays.id }).from(holidays).where(eq(holidays.year, year)).limit(1);
  if (any) return { seeded: false, count: 0 };
  const seedLogs = await db.select().from(auditLogs).where(eq(auditLogs.action, "HOLIDAY_SEED_DEFAULT"));
  if (seedLogs.some((r) => (r.details as { year?: number } | null)?.year === year)) return { seeded: false, count: 0 };
  // Ban web chi co MOT may chu nen gieo binh thuong (ban desktop tung khong
  // gieo o May xem vi du lieu cua may do chi la ban keo ve — ly do da het).
  const defaults = defaultHolidaysForYear(year);
  for (const h of defaults) await db.insert(holidays).values({ year, day: h.day, name: h.name });
  await writeAudit(db, actor, "HOLIDAY_SEED_DEFAULT", "holiday", null, `Khung lễ mặc định năm ${year}`, { year, count: defaults.length });
  return { seeded: true, count: defaults.length };
}

export async function listHolidays(db: DB, year: number) {
  return db.select().from(holidays).where(eq(holidays.year, year)).orderBy(asc(holidays.day));
}

export async function addHoliday(db: DB, actor: Actor, input: { day: string; name: string }) {
  assertWritable(actor);
  const year = Number(input.day.slice(0, 4));
  const [dup] = await db.select({ id: holidays.id }).from(holidays)
    .where(eq(holidays.day, input.day)).limit(1);
  if (dup) throw new ApiError(409, "HOLIDAY_EXISTS", "Ngày này đã có trong lịch lễ", "day");
  const [row] = await db.insert(holidays).values({ year, day: input.day, name: input.name }).returning();
  await writeAudit(db, actor, "HOLIDAY_ADD", "holiday", row.id, input.name, { day: input.day, year });
  return row;
}

export async function removeHoliday(db: DB, actor: Actor, id: string) {
  assertWritable(actor);
  const [h] = await db.select().from(holidays).where(eq(holidays.id, id)).limit(1);
  if (!h) throw new ApiError(404, "NOT_FOUND", "Không thấy ngày lễ");
  await db.delete(holidays).where(eq(holidays.id, id));
  await writeAudit(db, actor, "HOLIDAY_REMOVE", "holiday", h.id, h.name, { day: h.day, year: h.year });
  return { ok: true };
}

export { currentMonth };
