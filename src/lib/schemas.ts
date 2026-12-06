import { z } from "zod";
import { MONTH_RE } from "./labels";

export const monthSchema = z.string().regex(MONTH_RE, "Tháng phải dạng YYYY-MM");
export const moneyValue = z.number().int("Tiền phải là số nguyên đồng").min(0, "Tiền không được âm");

export const userCreateSchema = z.object({
  username: z.string().trim().min(3, "Tên đăng nhập tối thiểu 3 ký tự").max(50),
  displayName: z.string().trim().min(1, "Thiếu họ tên hiển thị").max(100),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
  role: z.enum(["admin", "accountant"]),
  viewOnly: z.boolean().optional(),
});
export const userUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  role: z.enum(["admin", "accountant"]).optional(),
  isActive: z.boolean().optional(),
  viewOnly: z.boolean().optional(),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").optional(),
});

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày phải dạng YYYY-MM-DD");

export const employeeCreateSchema = z.object({
  fullName: z.string().trim().min(1, "Thiếu họ tên").max(100),
  laborType: z.enum(["van_phong", "chinh_thuc", "thoi_vu"]),
  position: z.enum(["giam_doc", "truong_phong", "ky_su", "doi_truong", "cong_nhan"]),
  payType: z.enum(["luong_thang", "cong_nhat"]),
  birthDate: dateStr.nullish(),
  phone: z.string().trim().max(30).nullish(),
  address: z.string().trim().max(300).nullish(),
  bankName: z.string().trim().max(100).nullish(),
  bankAccount: z.string().trim().max(50).nullish(),
  taxCode: z.string().trim().max(20).nullish(),
  dependentsCount: z.number().int().min(0).max(30).optional(),
  startDate: dateStr,
  notes: z.string().trim().max(1000).nullish(),
  // Muc tien ban dau + thang hieu luc cua chung (mac dinh = thang vao lam)
  monthlySalary: moneyValue.nullish(),
  dailyRate: moneyValue.nullish(),
  insuranceBase: moneyValue.nullish(),
  moneyEffectiveMonth: monthSchema,
  confirmWarnings: z.boolean().optional(),
});

export const employeeUpdateSchema = z.object({
  fullName: z.string().trim().min(1).max(100).optional(),
  laborType: z.enum(["van_phong", "chinh_thuc", "thoi_vu"]).optional(),
  position: z.enum(["giam_doc", "truong_phong", "ky_su", "doi_truong", "cong_nhan"]).optional(),
  payType: z.enum(["luong_thang", "cong_nhat"]).optional(),
  birthDate: dateStr.nullish(),
  phone: z.string().trim().max(30).nullish(),
  address: z.string().trim().max(300).nullish(),
  bankName: z.string().trim().max(100).nullish(),
  bankAccount: z.string().trim().max(50).nullish(),
  taxCode: z.string().trim().max(20).nullish(),
  dependentsCount: z.number().int().min(0).max(30).optional(),
  startDate: dateStr.optional(),
  notes: z.string().trim().max(1000).nullish(),
  confirmWarnings: z.boolean().optional(),
});

export const moneyChangeSchema = z.object({
  field: z.enum(["monthly_salary", "daily_rate", "insurance_base"]),
  newValue: moneyValue.nullable(),
  effectiveMonth: monthSchema,
});

export const statusChangeSchema = z.object({
  status: z.enum(["dang_lam", "da_nghi"]),
  endDate: dateStr.nullish(),
});

export const calcSettingsSchema = z.object({
  standardWorkdays: z.number().optional(), hoursPerDay: z.number().optional(),
  otCoefficient: z.number().optional(), weeklyRestDay: z.number().int().optional(),
  baseSalary: z.number().optional(), regionalMinWage: z.number().optional(),
  bhxhEmp: z.number().optional(), bhytEmp: z.number().optional(), bhtnEmp: z.number().optional(),
  bhxhComp: z.number().optional(), bhytComp: z.number().optional(), bhtnComp: z.number().optional(),
  unionRate: z.number().optional(),
  personalDeduction: z.number().optional(), dependentDeduction: z.number().optional(),
  annualLeaveDays: z.number().optional(),
  brackets: z.array(z.object({ upTo: z.number().positive().nullable(), rate: z.number().min(0).max(100) })).optional(),
});

export const holidayCreateSchema = z.object({
  day: dateStr,
  name: z.string().trim().min(1, "Thiếu tên ngày lễ").max(200),
});

export const restoreSchema = z.object({
  kind: z.literal("DNME-PAYROLL-BACKUP"),
  schemaVersion: z.literal(1),
  exportedAt: z.string(),
  data: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
  confirm: z.literal(true, { message: "Phải xác nhận khôi phục" }),
});

// --- Lat 2: Cham cong ---
export const attendanceCellSchema = z.object({
  employeeId: z.string().min(1),
  day: dateStr,
  field: z.enum(["work", "ot", "waiting", "night"]),
  value: z.number().nullable(),
});

export const attendanceFillSchema = z.object({
  month: monthSchema,
  employeeId: z.string().min(1).optional(),
});

export const attendanceCopyDaySchema = z.object({
  month: monthSchema,
  fromDay: dateStr,
  toDay: dateStr,
});

export const attendanceMonthSchema = z.object({ month: monthSchema });

export const attendanceLockSchema = z.object({
  month: monthSchema,
  locked: z.boolean(),
});

export const importConfirmSchema = z.object({
  month: monthSchema,
  fileName: z.string().trim().min(1).max(300),
  people: z.array(z.object({
    employeeId: z.string().min(1),
    days: z.array(z.object({
      day: dateStr,
      work: z.number().nullable(),
      ot: z.number().min(0),
    })).max(31),
  })).max(50),
  report: z.object({ people: z.array(z.record(z.string(), z.unknown())) }).passthrough(),
});

// ---------- Lat 3: Phu cap + Tinh luong ----------
export const allowanceAssignmentSchema = z.object({
  itemId: z.string().min(1),
  employeeId: z.string().min(1),
  fromMonth: monthSchema,
  assigned: z.boolean(),
});

export const allowanceAmountSchema = z.object({
  itemId: z.string().min(1),
  employeeId: z.string().min(1).nullable(),
  amount: z.number().int().min(0),
  fromMonth: monthSchema,
  toMonth: monthSchema.nullable().optional(),
});

export const allowanceFlagsSchema = z.object({
  itemId: z.string().min(1),
  taxable: z.boolean(),
  inInsuranceBase: z.boolean(),
});

export const payrollEntrySchema = z.object({
  month: monthSchema,
  employeeId: z.string().min(1),
  kind: z.enum(["tam_ung", "thuong", "khau_tru_khac"]),
  entryDate: dateStr,
  amount: z.number().int().positive(),
  note: z.string().trim().max(500).nullable().optional(),
});

export const payrollEntryDeleteSchema = z.object({ entryId: z.string().min(1) });

export const payrollCloseSchema = z.object({ month: monthSchema });

export const payrollUncloseSchema = z.object({
  month: monthSchema,
  reason: z.string().trim().min(1).max(500),
});

// ---------- Lat 4: Bang luong + Thuong Tet + Dashboard ----------
export const payslipViewSchema = z.object({
  month: monthSchema,
  employeeId: z.string().min(1),
});

export const tetRoundSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  payDate: dateStr,
});

export const tetItemSchema = z.object({
  roundId: z.string().min(1),
  employeeId: z.string().min(1),
  amount: z.number().int().min(0),
});

export const tetItemPaidSchema = z.object({
  itemId: z.string().min(1),
  paid: z.boolean(),
});

export const tetItemDeleteSchema = z.object({ itemId: z.string().min(1) });
export const tetViewSchema = z.object({ itemId: z.string().min(1) });
