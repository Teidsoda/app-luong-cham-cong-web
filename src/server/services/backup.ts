import type { DB } from "@/lib/db";
import { backupRecords } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";

/**
 * Sao luu / khoi phuc TRONG APP cua ban web (SPEC-WEB Muc 5): duong khoi phuc
 * phu la xuat/khoi phuc JSON; sao luu chinh cua ban web la sao luu tu dong
 * hang ngay o tang van hanh may chu (Lat W3). Ban desktop tung sao luu bang
 * file du lieu .db — da go cung mo hinh 1 file tren may nguoi dung.
 */

export async function listBackupRecords(db: DB) {
  return db.select().from(backupRecords).orderBy(backupRecords.createdAt);
}

// ---------------------------------------------------------------------------
// Xuat / khoi phuc JSON — khoi phuc toan bo du lieu, chi vai Quan tri
// (kiem o API route), co ghi nhat ky.
// ---------------------------------------------------------------------------

import {
  users, employees, employeeMoneyHistory, regimeParameters,
  holidays, employeeCodeCounter, attendanceMonths, attendanceEntries, attendanceImports,
  allowanceItems, allowanceAssignments, allowanceAmounts,
  payrollPeriods, payrollEntries, payrollSlips,
  tetBonusRounds, tetBonusItems, appSettings,
} from "@/lib/db/schema";

export const BACKUP_JSON_KIND = "DNME-PAYROLL-BACKUP";

export type BackupJsonFile = {
  kind: string; schemaVersion: number; exportedAt: string; exportedBy: string;
  data: Record<string, Record<string, unknown>[]>;
};

const JSON_TABLES = {
  users, employees, employeeMoneyHistory,
  regimeParameters, holidays, employeeCodeCounter,
  attendanceMonths, attendanceEntries, attendanceImports,
  allowanceItems, allowanceAssignments, allowanceAmounts,
  payrollPeriods, payrollEntries, payrollSlips,
  tetBonusRounds, tetBonusItems, appSettings,
} as const;

export async function exportBackupJson(db: DB, actor: Actor): Promise<BackupJsonFile> {
  const data: Record<string, Record<string, unknown>[]> = {};
  for (const [name, table] of Object.entries(JSON_TABLES)) {
    data[name] = (await db.select().from(table as never)) as Record<string, unknown>[];
  }
  const file: BackupJsonFile = {
    kind: BACKUP_JSON_KIND, schemaVersion: 1,
    exportedAt: new Date().toISOString(), exportedBy: actor.username, data,
  };
  await db.insert(backupRecords).values({ kind: "json_export", createdBy: actor.username });
  await writeAudit(db, actor, "BACKUP_EXPORT", "backup", null, "Xuất file dự phòng JSON", {
    format: "json",
    tables: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])),
  });
  return file;
}

export async function restoreBackupJson(db: DB, actor: Actor, file: {
  kind: string; schemaVersion: number; exportedAt: string;
  data: Record<string, Record<string, unknown>[]>;
}): Promise<{ tables: Record<string, number> }> {
  assertWritable(actor);
  // --- Kiem tra file TRUOC khi cham vao du lieu hien tai ---
  if (file.kind !== BACKUP_JSON_KIND || file.schemaVersion !== 1) {
    throw new ApiError(422, "INVALID_BACKUP", "File không đúng định dạng dự phòng JSON của app (kind/schemaVersion)");
  }
  // File xuat tu ban desktop (truoc Thay doi kien truc so 2) chua co bang
  // app_settings — chap nhan va coi nhu trong, cac bang con lai van kiem chat.
  if (file.data.appSettings === undefined) file = { ...file, data: { ...file.data, appSettings: [] } };
  for (const k of Object.keys(JSON_TABLES)) {
    if (!Array.isArray(file.data[k])) throw new ApiError(422, "INVALID_BACKUP", `File dự phòng thiếu bảng ${k}`);
    for (const row of file.data[k]) {
      if (!row || typeof row !== "object" || Array.isArray(row)) {
        throw new ApiError(422, "INVALID_BACKUP", `Bảng ${k} có dòng không hợp lệ`);
      }
    }
  }
  // Khoa ngoai trong file phai tu khop: moi dong con phai tro toi nhan vien co trong file
  const empIds = new Set((file.data.employees as { id?: unknown }[]).map((r) => r.id));
  for (const row of file.data.allowanceAmounts as { employeeId?: unknown }[]) {
    if (row.employeeId !== null && row.employeeId !== undefined
      && (typeof row.employeeId !== "string" || !empIds.has(row.employeeId))) {
      throw new ApiError(422, "INVALID_BACKUP", "Bảng allowanceAmounts có dòng trỏ tới nhân viên không có trong file dự phòng");
    }
  }
  for (const k of ["employeeMoneyHistory", "attendanceEntries", "allowanceAssignments", "payrollEntries", "payrollSlips", "tetBonusItems"] as const) {
    for (const row of file.data[k] as { employeeId?: unknown }[]) {
      if (typeof row.employeeId !== "string" || !empIds.has(row.employeeId)) {
        throw new ApiError(422, "INVALID_BACKUP", `Bảng ${k} có dòng trỏ tới nhân viên không có trong file dự phòng`);
      }
    }
  }
  const counts: Record<string, number> = {};
  for (const [name] of Object.entries(JSON_TABLES)) counts[name] = file.data[name].length;

  // --- Toan bo xoa + nap lai trong DUNG MOT giao dich: loi giua chung -> quay lui
  // toan bo, du lieu hien tai nguyen ven (phieu QC-L2-01). Driver libSQL chay
  // bat dong bo nen cac lenh trong giao dich phai await tung lenh.
  await db.transaction(async (tx) => {
    // Xoa bang con truoc, bang cha sau (an toan khoa ngoai)
    await tx.delete(attendanceEntries);
    await tx.delete(allowanceAssignments);
    await tx.delete(allowanceAmounts);
    await tx.delete(payrollEntries);
    await tx.delete(payrollSlips);
    await tx.delete(tetBonusItems);
    await tx.delete(employeeMoneyHistory);
    await tx.delete(employees);
    await tx.delete(allowanceItems);
    await tx.delete(attendanceImports);
    await tx.delete(attendanceMonths);
    await tx.delete(payrollPeriods);
    await tx.delete(tetBonusRounds);
    await tx.delete(regimeParameters);
    await tx.delete(holidays);
    await tx.delete(appSettings);
    await tx.delete(users);
    await tx.delete(employeeCodeCounter);
    // Nap lai theo thu tu phu thuoc (cha truoc, con sau — dung thu tu JSON_TABLES)
    const legacyDependents = Array.isArray(file.data.dependents)
      ? (file.data.dependents as { employeeId?: unknown }[]) : null;
    for (const [name, table] of Object.entries(JSON_TABLES)) {
      let rows = file.data[name] as Record<string, unknown>[];
      if (name === "employees" && legacyDependents) {
        rows = rows.map((r) => ({
          ...r,
          dependentsCount: legacyDependents.filter((d) => d.employeeId === r.id).length,
        }));
      }
      if (rows.length > 0) await tx.insert(table as never).values(rows as never);
    }
  });
  await db.insert(backupRecords).values({
    kind: "json_restore", createdBy: actor.username,
    note: `Khôi phục từ file JSON xuất lúc ${file.exportedAt}`,
  });
  await writeAudit(db, actor, "BACKUP_RESTORE", "backup", null, "Khôi phục dữ liệu từ file dự phòng JSON", {
    format: "json", exportedAt: file.exportedAt, tables: counts,
  });
  return { tables: counts };
}
