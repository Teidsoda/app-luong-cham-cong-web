import { asc } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { employees } from "@/lib/db/schema";
import {
  computeLeaveAllocation, holidaySetOfYear, isSunday,
} from "@/server/services/attendance";

/** Ket qua doc file BCC (bo doc o parse-bcc.ts — chi doc, chua ghi gi). */
export interface ParsedBccRow {
  name: string;
  nc: (number | null)[]; // theo thu tu ngay trong thang
  tc: (number | null)[];
  fileTotals: { nc: number | null; tc: number | null; le: number | null; phep: number | null; cn: number | null };
  weird: { day: string; raw: string }[];
}
export interface ParsedBcc {
  month: number;
  year: number;
  dayDates: string[]; // ISO cua tung cot ngay
  rows: ParsedBccRow[];
}

/** Chuan hoa ho ten de ghep: bo dau, thuong, gon khoang trang. */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export interface PreviewRow {
  name: string;
  employeeId: string | null;
  employeeLabel: string | null;
  days: { day: string; work: number | null; ot: number }[];
  computed: { nc: number; tc: number; cn: number; le: number; phep: number };
  file: { nc: number | null; tc: number | null; cn: number | null; le: number | null; phep: number | null };
  diffs: string[];
  weird: { day: string; raw: string }[];
  /** Ngay co gia tri trong file nhung ngoai khoang lam viec cua nhan vien — bi bo qua, khong dua vao du lieu xac nhan (QC-L2-02). */
  skippedDays: string[];
}

export interface ImportPreview {
  monthMatch: boolean;
  fileMonth: string;
  rows: PreviewRow[];
  unmatchedNames: string[];
}

/** Xem truoc import: ghep nguoi theo ho ten chuan hoa + doi chieu tong app tinh vs cot tong trong file. Chua ghi du lieu. */
export async function buildImportPreview(db: DB, month: string, parsed: ParsedBcc): Promise<ImportPreview> {
  const fileMonth = `${parsed.year}-${String(parsed.month).padStart(2, "0")}`;
  const year = Number(month.slice(0, 4));
  const holidaySet = await holidaySetOfYear(db, year);
  const holidaysInMonth = parsed.dayDates.filter((d) => holidaySet.has(d)).length;
  const all = await db.select().from(employees).orderBy(asc(employees.code));
  const byName = new Map<string, typeof all[number]>();
  for (const e of all) if (!e.deletedAt) byName.set(normalizeName(e.fullName), e);

  const rows: PreviewRow[] = [];
  const unmatchedNames: string[] = [];
  for (const r of parsed.rows) {
    const emp = byName.get(normalizeName(r.name)) ?? null;
    if (!emp) unmatchedNames.push(r.name);
    const allDays = parsed.dayDates.map((day, i) => ({
      day, work: r.nc[i] ?? null, ot: r.tc[i] ?? 0,
    }));
    // QC-L2-02: o ngoai khoang lam viec (truoc ngay vao / sau ngay nghi) bi loai
    // khoi du lieu xac nhan va liet ke cong khai o skippedDays de nguoi dung thay.
    const inRange = (day: string) => !emp || (day >= emp.startDate && (!emp.endDate || day <= emp.endDate));
    const skippedDays = emp
      ? allDays.filter((d) => !inRange(d.day) && (d.work !== null || d.ot > 0)).map((d) => d.day)
      : [];
    const days = allDays.filter((d) => inRange(d.day));
    let nc = 0, tc = 0, cn = 0;
    for (const d of days) {
      if (d.work) { nc += d.work; if (isSunday(d.day) && !holidaySet.has(d.day)) cn += d.work; }
      tc += d.ot;
    }
    // Phep theo quy luat ngay 0: tam tinh tren du lieu file (cong don ca nam can du lieu da luu — o buoc xem truoc chi tinh rieng trong file nay cong phan da co trong app)
    let phep = 0;
    if (emp) {
      const alloc = await computeLeaveAllocation(db, emp, year);
      const zeroInFile = days.filter((d) => d.work === 0).length;
      const usedBefore = alloc.totalPaid + alloc.totalUnpaid;
      phep = Math.max(0, Math.min(zeroInFile, alloc.quota - usedBefore));
    }
    const computed = { nc, tc, cn, le: holidaysInMonth, phep };
    const file = { nc: r.fileTotals.nc, tc: r.fileTotals.tc, cn: r.fileTotals.cn, le: r.fileTotals.le, phep: r.fileTotals.phep };
    const diffs: string[] = [];
    const cmp = (label: string, a: number, b: number | null) => {
      if (b !== null && a !== b) diffs.push(`${label}: app tính ${a} — file ghi ${b}`);
    };
    cmp("Tổng NC", nc, file.nc);
    cmp("Tổng TC", tc, file.tc);
    cmp("CN", cn, file.cn);
    cmp("Lễ", holidaysInMonth, file.le);
    if (emp) cmp("Phép", phep, file.phep);
    rows.push({
      name: r.name,
      employeeId: emp?.id ?? null,
      employeeLabel: emp ? `${emp.code} · ${emp.fullName}` : null,
      days, computed, file, diffs, weird: r.weird, skippedDays,
    });
  }
  return { monthMatch: fileMonth === month, fileMonth, rows, unmatchedNames };
}
