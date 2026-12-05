import {
  sqliteTable, text, integer, real, uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { randomUUID } from "node:crypto";

// --- SQLite 1 file (Thay doi kien truc so 1, QD-05). Enum luu dang text co kieu union. ---

export type UserRole = "admin" | "accountant";
export type LaborType = "van_phong" | "chinh_thuc" | "thoi_vu";
export type Position = "giam_doc" | "truong_phong" | "ky_su" | "doi_truong" | "cong_nhan";
export type PayType = "luong_thang" | "cong_nhat";
export type EmployeeStatus = "dang_lam" | "da_nghi";
export type MoneyField = "monthly_salary" | "daily_rate" | "insurance_base";

const idCol = () => text("id").primaryKey().$defaultFn(() => randomUUID());
const createdAtCol = () =>
  text("created_at").notNull().$defaultFn(() => new Date().toISOString());
const updatedAtCol = () =>
  text("updated_at").notNull().$defaultFn(() => new Date().toISOString());

export const users = sqliteTable("users", {
  id: idCol(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<UserRole>().notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  // Cong chi-xem THEO TAI KHOAN (Thay doi kien truc so 2, SPEC-WEB Muc 3): tai khoan
  // duoc danh dau chi xem thi moi thao tac ghi bi chan o tang xu ly, ke ca vai Quan tri.
  viewOnly: integer("view_only", { mode: "boolean" }).notNull().default(false),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

/** Bo dem ma nhan vien: seq chi tang, khong tai su dung (luat khoa Nhan vien). */
export const employeeCodeCounter = sqliteTable("employee_code_counter", {
  id: integer("id").primaryKey(),
  nextSeq: integer("next_seq").notNull(),
});

export const employees = sqliteTable("employees", {
  id: idCol(),
  code: text("code").notNull().unique(),
  fullName: text("full_name").notNull(),
  laborType: text("labor_type").$type<LaborType>().notNull(),
  position: text("position").$type<Position>().notNull(),
  payType: text("pay_type").$type<PayType>().notNull(),
  birthDate: text("birth_date"),
  phone: text("phone"),
  address: text("address"),
  bankName: text("bank_name"),
  bankAccount: text("bank_account"),
  cccd: text("cccd"),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  status: text("status").$type<EmployeeStatus>().notNull().default("dang_lam"),
  notes: text("notes"),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
  deletedAt: text("deleted_at"),
});

/** Lich su muc tien: moi thay doi la 1 dong co thang hieu luc, khong sua de. */
export const employeeMoneyHistory = sqliteTable("employee_money_history", {
  id: idCol(),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  field: text("field").$type<MoneyField>().notNull(),
  oldValue: integer("old_value"),
  newValue: integer("new_value"),
  effectiveMonth: text("effective_month").notNull(), // YYYY-MM
  changedBy: text("changed_by").notNull(),
  createdAt: createdAtCol(),
});

export const dependents = sqliteTable("dependents", {
  id: idCol(),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  fullName: text("full_name").notNull(),
  relation: text("relation").notNull(),
  birthYear: integer("birth_year"),
  notes: text("notes"),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

/** Tham so Che do: gia tri + hieu luc tu thang + can cu van ban. Doi = them dong moi. */
export const regimeParameters = sqliteTable("regime_parameters", {
  id: idCol(),
  paramKey: text("param_key").notNull(),
  name: text("name").notNull(),
  paramGroup: text("param_group").notNull(),
  unit: text("unit").notNull(), // percent | vnd | days | multiplier | json | flag
  valueNum: real("value_num"),
  valueText: text("value_text"),
  effectiveFromMonth: text("effective_from_month").notNull(), // YYYY-MM
  legalBasis: text("legal_basis").notNull(),
  note: text("note"),
  createdBy: text("created_by").notNull(),
  createdAt: createdAtCol(),
}, (t) => [uniqueIndex("regime_param_key_month_uniq").on(t.paramKey, t.effectiveFromMonth)]);

export const holidays = sqliteTable("holidays", {
  id: idCol(),
  year: integer("year").notNull(),
  day: text("day").notNull(), // YYYY-MM-DD
  name: text("name").notNull(),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
}, (t) => [uniqueIndex("holiday_day_uniq").on(t.day)]);

/** Nhat ky he thong: ai - lam gi - voi du lieu cua ai - luc nao - cu -> moi. */
export const auditLogs = sqliteTable("audit_logs", {
  id: idCol(),
  actorUsername: text("actor_username").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id"),
  entityLabel: text("entity_label"),
  details: text("details", { mode: "json" }).$type<Record<string, unknown>>(),
  createdAt: createdAtCol(),
});

export const backupRecords = sqliteTable("backup_records", {
  id: idCol(),
  kind: text("kind").notNull(), // file_export | file_restore
  filename: text("filename"),
  note: text("note"),
  createdBy: text("created_by").notNull(),
  createdAt: createdAtCol(),
});

// --- Lat 2: Cham cong ---
/** Trang thai bang cong theo ky (thang): khoa theo ky luong — Lat 3 dieu khien qua day. */
export const attendanceMonths = sqliteTable("attendance_months", {
  id: idCol(),
  month: text("month").notNull().unique(), // YYYY-MM
  locked: integer("locked", { mode: "boolean" }).notNull().default(false),
  lockedAt: text("locked_at"),
  lockedBy: text("locked_by"),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

/** Mot o du lieu cong cua 1 nguoi trong 1 ngay. workValue null = chua cham. */
export const attendanceEntries = sqliteTable("attendance_entries", {
  id: idCol(),
  month: text("month").notNull(), // YYYY-MM (truy van theo thang)
  employeeId: text("employee_id").notNull().references(() => employees.id),
  day: text("day").notNull(), // YYYY-MM-DD
  workValue: real("work_value"), // 1 | 0.5 | 0 | null
  otHours: real("ot_hours").notNull().default(0),
  waitingDays: real("waiting_days").notNull().default(0), // cho viec: theo NGAY, le 0.5
  nightHours: real("night_hours").notNull().default(0), // truc dem: theo GIO, le 0.5
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
}, (t) => [uniqueIndex("attendance_emp_day_uniq").on(t.employeeId, t.day)]);

/** Moi lan import Excel thanh cong: ten file + bao cao doi chieu da tinh. */
export const attendanceImports = sqliteTable("attendance_imports", {
  id: idCol(),
  month: text("month").notNull(),
  fileName: text("file_name").notNull(),
  importedBy: text("imported_by").notNull(),
  report: text("report", { mode: "json" }).$type<Record<string, unknown>>(),
  createdAt: createdAtCol(),
});

// ---------- Lat 3: Phu cap ----------
export const allowanceItems = sqliteTable("allowance_items", {
  id: idCol(),
  code: text("code").notNull().unique(), // an_trua | xang_xe | trach_nhiem | quan_ly
  name: text("name").notNull(),
  kind: text("kind").notNull(), // chia_ngay (ca 4 khoan DNME deu giam theo ngay cong thuc te)
  taxable: integer("taxable").notNull().default(1),
  inInsuranceBase: integer("in_insurance_base").notNull().default(0),
  mealCapApplies: integer("meal_cap_applies").notNull().default(0), // chi an_trua: chiu thue phan vuot han muc an ca
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAtCol(),
});

export const allowanceAssignments = sqliteTable("allowance_assignments", {
  id: idCol(),
  itemId: text("item_id").notNull().references(() => allowanceItems.id),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  fromMonth: text("from_month").notNull(),
  toMonth: text("to_month"),
  createdAt: createdAtCol(),
}, (t) => [uniqueIndex("allowance_assignments_uq").on(t.itemId, t.employeeId, t.fromMonth)]);

export const allowanceAmounts = sqliteTable("allowance_amounts", {
  id: idCol(),
  itemId: text("item_id").notNull().references(() => allowanceItems.id),
  employeeId: text("employee_id").references(() => employees.id), // null = muc chung
  amount: integer("amount").notNull(), // so tien THANG (dong)
  fromMonth: text("from_month").notNull(),
  toMonth: text("to_month"),
  createdAt: createdAtCol(),
}, (t) => [uniqueIndex("allowance_amounts_uq").on(t.itemId, t.employeeId, t.fromMonth)]);

// ---------- Lat 3: Tinh luong ----------
export const payrollPeriods = sqliteTable("payroll_periods", {
  id: idCol(),
  month: text("month").notNull().unique(),
  status: text("status").notNull().default("draft"), // draft | closed
  closeCount: integer("close_count").notNull().default(0),
  closedAt: text("closed_at"),
  closedBy: text("closed_by"),
  lastUncloseReason: text("last_unclose_reason"),
  createdAt: createdAtCol(),
  updatedAt: updatedAtCol(),
});

export const payrollEntries = sqliteTable("payroll_entries", {
  id: idCol(),
  month: text("month").notNull(),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  kind: text("kind").notNull(), // tam_ung | thuong | khau_tru_khac
  entryDate: text("entry_date").notNull(),
  amount: integer("amount").notNull(),
  note: text("note"),
  createdBy: text("created_by").notNull(),
  createdAt: createdAtCol(),
});

export const payrollSlips = sqliteTable("payroll_slips", {
  id: idCol(),
  month: text("month").notNull(),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  closeCount: integer("close_count").notNull(),
  status: text("status").notNull().default("current"), // current | superseded
  data: text("data", { mode: "json" }).notNull(), // toan bo dong tien + dau vao tai thoi diem chot (dong bang)
  createdAt: createdAtCol(),
}, (t) => [uniqueIndex("payroll_slips_uq").on(t.month, t.employeeId, t.closeCount)]);

// ---------- Lat 4: Thuong Tet (dot rieng, phieu rieng) ----------
export const tetBonusRounds = sqliteTable("tet_bonus_rounds", {
  id: idCol(),
  year: integer("year").notNull().unique(),
  payDate: text("pay_date").notNull(), // ngay tra — thue cong vao thang cua ngay nay
  createdBy: text("created_by").notNull(),
  createdAt: createdAtCol(),
});

export const tetBonusItems = sqliteTable("tet_bonus_items", {
  id: idCol(),
  roundId: text("round_id").notNull().references(() => tetBonusRounds.id),
  employeeId: text("employee_id").notNull().references(() => employees.id),
  amount: integer("amount").notNull(), // nhap tay hoan toan, app khong goi y cong thuc
  paid: integer("paid").notNull().default(0),
  createdAt: createdAtCol(),
}, (t) => [uniqueIndex("tet_bonus_items_uq").on(t.roundId, t.employeeId)]);

/** Cai dat chung cua he thong (Thay doi kien truc so 2): truoc day nam o file
 * cau hinh may (app-config.json); ban web luu trong DB — khoa/gia tri don gian,
 * hien tai dung cho «ten don vi» in o dau phieu luong. */
export const appSettings = sqliteTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: updatedAtCol(),
});
