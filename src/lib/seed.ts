import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import type { DB } from "./db";
import { users, employeeCodeCounter, regimeParameters, allowanceItems } from "./db/schema";

type ParamSeed = {
  key: string; name: string; group: string; unit: string;
  valueNum?: number | null; valueText?: string | null;
  from: string; basis: string; note?: string;
};

const INIT_NOTE = "Gia tri khoi tao theo file CHI-TIET-TAB-CHE-DO da khoa 28/11/2026";

/** Tham so mac dinh — chi so lieu co nguon trong file Che do da khoa. */
export const PARAM_SEEDS: ParamSeed[] = [
  // Bao hiem (Muc 2 file Che do)
  { key: "bhxh_company", name: "BHXH — phần công ty đóng", group: "Bảo hiểm", unit: "percent", valueNum: 17.5, from: "2025-01", basis: "Luật BHXH và văn bản hướng dẫn hiện hành (Mục 2, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "bhxh_employee", name: "BHXH — phần người lao động đóng", group: "Bảo hiểm", unit: "percent", valueNum: 8, from: "2025-01", basis: "Luật BHXH và văn bản hướng dẫn hiện hành (Mục 2, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "bhyt_company", name: "BHYT — phần công ty đóng", group: "Bảo hiểm", unit: "percent", valueNum: 3, from: "2025-01", basis: "Luật BHYT và văn bản hướng dẫn hiện hành (Mục 2, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "bhyt_employee", name: "BHYT — phần người lao động đóng", group: "Bảo hiểm", unit: "percent", valueNum: 1.5, from: "2025-01", basis: "Luật BHYT và văn bản hướng dẫn hiện hành (Mục 2, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "bhtn_company", name: "BHTN — phần công ty đóng", group: "Bảo hiểm", unit: "percent", valueNum: 1, from: "2025-01", basis: "Luật Việc làm và văn bản hướng dẫn hiện hành (Mục 2, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "bhtn_employee", name: "BHTN — phần người lao động đóng", group: "Bảo hiểm", unit: "percent", valueNum: 1, from: "2025-01", basis: "Luật Việc làm và văn bản hướng dẫn hiện hành (Mục 2, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "bhxh_bhyt_cap_multiplier", name: "Trần căn cứ BHXH/BHYT (số lần lương cơ sở)", group: "Bảo hiểm", unit: "multiplier", valueNum: 20, from: "2025-01", basis: "Mục 2, CHI-TIET-TAB-CHE-DO: không vượt 20 lần mức lương cơ sở", note: INIT_NOTE },
  { key: "bhtn_cap_multiplier", name: "Trần căn cứ BHTN (số lần lương tối thiểu vùng)", group: "Bảo hiểm", unit: "multiplier", valueNum: 20, from: "2025-01", basis: "Mục 2, CHI-TIET-TAB-CHE-DO: không vượt 20 lần mức lương tối thiểu vùng", note: INIT_NOTE },
  { key: "base_salary", name: "Mức lương cơ sở (để áp trần BHXH/BHYT)", group: "Bảo hiểm", unit: "vnd", valueNum: 2340000, from: "2024-07", basis: "Nghị định 73/2024/NĐ-CP — lương cơ sở 2.340.000đ từ 01/07/2024 (Kiến trúc sư cấp số 28/11/2026 sau khi đối chiếu nguồn chính thức)", note: INIT_NOTE },
  { key: "base_salary", name: "Mức lương cơ sở (để áp trần BHXH/BHYT)", group: "Bảo hiểm", unit: "vnd", valueNum: 2530000, from: "2026-07", basis: "Nghị định 161/2026/NĐ-CP — lương cơ sở 2.530.000đ từ 07/2026 (Kiến trúc sư cấp số 28/11/2026)", note: INIT_NOTE },
  { key: "regional_min_wage", name: "Mức lương tối thiểu vùng áp dụng (để áp trần BHTN)", group: "Bảo hiểm", unit: "vnd", valueNum: 4960000, from: "2024-07", basis: "Nghị định 74/2024/NĐ-CP — lương tối thiểu vùng I 4.960.000đ từ 01/07/2024; DNME ở Thủ Đức thuộc vùng I (Kiến trúc sư cấp số 28/11/2026)", note: INIT_NOTE },
  { key: "regional_min_wage", name: "Mức lương tối thiểu vùng áp dụng (để áp trần BHTN)", group: "Bảo hiểm", unit: "vnd", valueNum: 5310000, from: "2026-01", basis: "Nghị định 293/2025/NĐ-CP — lương tối thiểu vùng I 5.310.000đ từ 01/01/2026 (Kiến trúc sư cấp số 28/11/2026)", note: INIT_NOTE },
  { key: "union_fund_enabled", name: "Kinh phí công đoàn 2% (0 = tắt, 1 = bật)", group: "Bảo hiểm", unit: "flag", valueNum: 0, from: "2025-01", basis: "Mặc định tạm TẮT — anh Đạt chưa chốt khác (Mục 8, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  // Thue TNCN (Muc 3)
  { key: "pit_personal_deduction", name: "Giảm trừ bản thân", group: "Thuế TNCN", unit: "vnd", valueNum: 11000000, from: "2025-01", basis: "Mức áp dụng đến hết kỳ tính thuế 2025 (Mục 3, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "pit_personal_deduction", name: "Giảm trừ bản thân", group: "Thuế TNCN", unit: "vnd", valueNum: 15500000, from: "2026-01", basis: "Nghị quyết 110/2025/UBTVQH15; Luật Thuế TNCN 109/2025/QH15", note: INIT_NOTE },
  { key: "pit_dependent_deduction", name: "Giảm trừ mỗi người phụ thuộc", group: "Thuế TNCN", unit: "vnd", valueNum: 4400000, from: "2025-01", basis: "Mức áp dụng đến hết kỳ tính thuế 2025 (Mục 3, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "pit_dependent_deduction", name: "Giảm trừ mỗi người phụ thuộc", group: "Thuế TNCN", unit: "vnd", valueNum: 6200000, from: "2026-01", basis: "Nghị quyết 110/2025/UBTVQH15; Luật Thuế TNCN 109/2025/QH15", note: INIT_NOTE },
  { key: "pit_brackets", name: "Biểu thuế lũy tiến từng phần (theo tháng)", group: "Thuế TNCN", unit: "json", valueText: JSON.stringify([{ upTo: 10000000, rate: 5 }, { upTo: 30000000, rate: 10 }, { upTo: 60000000, rate: 20 }, { upTo: 100000000, rate: 30 }, { upTo: null, rate: 35 }]), from: "2026-01", basis: "Luật Thuế TNCN 109/2025/QH15 — biểu 5 bậc (Mục 3, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
  { key: "meal_tax_free_cap", name: "Hạn mức phụ cấp ăn ca không tính thuế", group: "Thuế TNCN", unit: "vnd", valueNum: 730000, from: "2025-01", basis: "Thông tư 111/2013/TT-BTC và sửa đổi (Mục 3, CHI-TIET-TAB-CHE-DO — đối chiếu lại số hiệu khi cần)", note: INIT_NOTE },
  // Phep nam (Muc 4)
  { key: "annual_leave_days", name: "Hạn mức phép năm", group: "Phép năm", unit: "days", valueNum: 12, from: "2025-01", basis: "Điều 113 Bộ luật Lao động 2019 (Mục 4, CHI-TIET-TAB-CHE-DO)", note: "Vào làm giữa năm tính tỉ lệ: mỗi tháng làm việc = 1 ngày; phép dư cuối năm mất" },
  // Tang ca va khoan dac biet (Muc 6)
  { key: "ot_weekday_rate", name: "Hệ số tăng ca — ngày thường", group: "Tăng ca & khoản đặc biệt", unit: "percent", valueNum: 150, from: "2025-01", basis: "Điều 98 Bộ luật Lao động 2019", note: INIT_NOTE },
  { key: "ot_sunday_rate", name: "Hệ số tăng ca — ngày nghỉ hằng tuần (chủ nhật)", group: "Tăng ca & khoản đặc biệt", unit: "percent", valueNum: 200, from: "2025-01", basis: "Điều 98 Bộ luật Lao động 2019", note: INIT_NOTE },
  { key: "ot_holiday_rate", name: "Hệ số tăng ca — ngày lễ", group: "Tăng ca & khoản đặc biệt", unit: "percent", valueNum: 300, from: "2025-01", basis: "Điều 98 Bộ luật Lao động 2019", note: INIT_NOTE },
  { key: "waiting_work_rate", name: "Chờ việc — tỉ lệ lương 1 ngày cho mỗi ngày chờ", group: "Tăng ca & khoản đặc biệt", unit: "percent", valueNum: 50, from: "2025-01", basis: "Quyết định công ty — anh Đạt chốt 28/11/2026 (Mục 6, CHI-TIET-TAB-CHE-DO): tính theo NGÀY, lẻ 0,5 ngày", note: INIT_NOTE },
  { key: "night_duty_rate", name: "Trực đêm — hệ số trên đơn giá giờ", group: "Tăng ca & khoản đặc biệt", unit: "percent", valueNum: 150, from: "2025-01", basis: "Quyết định công ty — anh Đạt chốt 28/11/2026 (Mục 6, CHI-TIET-TAB-CHE-DO): (lương ngày ÷ 8) × giờ trực × 1,5", note: INIT_NOTE },
  // Ky luong (Muc 7)
  { key: "standard_workdays", name: "Ngày công chuẩn của tháng (mẫu số quy đổi)", group: "Kỳ lương", unit: "days", valueNum: 26, from: "2025-01", basis: "Quyết định công ty — anh Đạt chốt 28/11/2026 (Mục 7, CHI-TIET-TAB-CHE-DO)", note: INIT_NOTE },
];

export async function seedIfEmpty(db: DB): Promise<void> {
  const existingCounter = await db.select().from(employeeCodeCounter).where(eq(employeeCodeCounter.id, 1));
  if (existingCounter.length === 0) {
    await db.insert(employeeCodeCounter).values({ id: 1, nextSeq: 1 });
  }
  const existingParams = await db.select({ id: regimeParameters.id }).from(regimeParameters).limit(1);
  if (existingParams.length === 0) {
    await db.insert(regimeParameters).values(PARAM_SEEDS.map((p) => ({
      paramKey: p.key, name: p.name, paramGroup: p.group, unit: p.unit,
      valueNum: p.valueNum ?? null, valueText: p.valueText ?? null,
      effectiveFromMonth: p.from, legalBasis: p.basis, note: p.note ?? null,
      createdBy: "system-seed",
    })));
  }
  // Lat 3: 4 khoan phu cap chinh thuc cua DNME (CHI-TIET-TAB-PHU-CAP Muc 4 — da khoa)
  const existingItems = await db.select({ id: allowanceItems.id }).from(allowanceItems).limit(1);
  if (existingItems.length === 0) {
    await db.insert(allowanceItems).values([
      { code: "an_trua", name: "Ăn trưa", kind: "chia_ngay", taxable: 1, inInsuranceBase: 0, mealCapApplies: 1, sortOrder: 1 },
      { code: "xang_xe", name: "Xăng xe", kind: "chia_ngay", taxable: 1, inInsuranceBase: 0, mealCapApplies: 0, sortOrder: 2 },
      { code: "trach_nhiem", name: "Trách nhiệm", kind: "chia_ngay", taxable: 1, inInsuranceBase: 0, mealCapApplies: 0, sortOrder: 3 },
      { code: "quan_ly", name: "Quản lý", kind: "chia_ngay", taxable: 1, inInsuranceBase: 0, mealCapApplies: 0, sortOrder: 4 },
    ]);
  }
  const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
  if (existingUsers.length === 0) {
    const adminUser = process.env.SEED_ADMIN_USERNAME;
    const adminPass = process.env.SEED_ADMIN_PASSWORD;
    const accUser = process.env.SEED_ACCOUNTANT_USERNAME;
    const accPass = process.env.SEED_ACCOUNTANT_PASSWORD;
    const rows: (typeof users.$inferInsert)[] = [];
    if (adminUser && adminPass) rows.push({
      username: adminUser, displayName: "Quản trị", role: "admin",
      passwordHash: await bcrypt.hash(adminPass, 12),
    });
    if (accUser && accPass) rows.push({
      username: accUser, displayName: "Kế toán", role: "accountant",
      passwordHash: await bcrypt.hash(accPass, 12),
    });
    if (rows.length > 0) await db.insert(users).values(rows);
  }
}
