import type { DB } from "@/lib/db";
import { appSettings } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";

/**
 * CAI DAT GIA TRI HIEN HANH (Thay doi so 3 — SPEC-KHUNG-TINH-MOI Muc 4):
 * moi tham so tinh luong la MOT gia tri hien hanh, sua la ap dung ngay cho moi
 * ky CHUA chot (ky da chot dong bang phieu nen khong bi tinh lai). Bo co che
 * hieu luc theo thang + can cu van ban cua tab Che do cu. Luu o bang
 * app_settings voi tien to "calc."; thieu khoa nao thi gieo mac dinh theo SPEC.
 */

export interface PitBracket { upTo: number | null; rate: number }

export interface CalcSettings {
  standardWorkdays: number;   // cong chuan (mac dinh 26)
  hoursPerDay: number;        // gio / cong (mac dinh 8)
  otCoefficient: number;       // he so tang ca duy nhat (mac dinh 1,5)
  weeklyRestDay: number;      // 0 = Chu nhat ... 6 = Thu bay (mac dinh 0)
  baseSalary: number;         // luong co so — tran BHXH/BHYT = 20 lan
  regionalMinWage: number;    // luong toi thieu vung — tran BHTN = 20 lan
  bhxhEmp: number; bhytEmp: number; bhtnEmp: number;       // % phan NLĐ
  bhxhComp: number; bhytComp: number; bhtnComp: number;    // % phan cong ty
  unionRate: number;          // % kinh phi cong doan (phan cong ty)
  personalDeduction: number;  // giam tru ban than (dong/thang)
  dependentDeduction: number; // giam tru moi nguoi phu thuoc (dong/thang)
  annualLeaveDays: number;    // han muc phep nam (mac dinh 12)
  brackets: PitBracket[];     // bieu thue luy tien 5 bac
}

export const CALC_DEFAULTS: CalcSettings = {
  standardWorkdays: 26,
  hoursPerDay: 8,
  otCoefficient: 1.5,
  weeklyRestDay: 0,
  baseSalary: 2340000,       // NĐ 73/2024 — tu 01/7/2026 sua tay thanh 2.530.000 (NĐ 161/2026)
  regionalMinWage: 5310000,  // NĐ 293/2025, vung I tu 01/01/2026
  bhxhEmp: 8, bhytEmp: 1.5, bhtnEmp: 1,
  bhxhComp: 17.5, bhytComp: 3, bhtnComp: 1,
  unionRate: 2,
  personalDeduction: 15500000,  // NQ 110/2025 + Luat TNCN 109/2025 (tu 2026)
  dependentDeduction: 6200000,
  annualLeaveDays: 12,          // Dieu 113 BLLĐ 2019
  brackets: [
    { upTo: 10000000, rate: 5 }, { upTo: 30000000, rate: 10 },
    { upTo: 60000000, rate: 20 }, { upTo: 100000000, rate: 30 },
    { upTo: null, rate: 35 },
  ],
};

const NUM_KEYS: [keyof CalcSettings, string][] = [
  ["standardWorkdays", "calc.standard_workdays"],
  ["hoursPerDay", "calc.hours_per_day"],
  ["otCoefficient", "calc.ot_coefficient"],
  ["weeklyRestDay", "calc.weekly_rest_day"],
  ["baseSalary", "calc.base_salary"],
  ["regionalMinWage", "calc.regional_min_wage"],
  ["bhxhEmp", "calc.bhxh_emp"], ["bhytEmp", "calc.bhyt_emp"], ["bhtnEmp", "calc.bhtn_emp"],
  ["bhxhComp", "calc.bhxh_comp"], ["bhytComp", "calc.bhyt_comp"], ["bhtnComp", "calc.bhtn_comp"],
  ["unionRate", "calc.union_rate"],
  ["personalDeduction", "calc.personal_deduction"],
  ["dependentDeduction", "calc.dependent_deduction"],
  ["annualLeaveDays", "calc.annual_leave_days"],
];
const BRACKETS_KEY = "calc.pit_brackets";

async function setKey(db: DB, key: string, value: string) {
  await db.insert(appSettings).values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: new Date().toISOString() } });
}

/** Doc toan bo gia tri hien hanh; khoa nao chua co thi gieo mac dinh SPEC. */
export async function getCalcSettings(db: DB): Promise<CalcSettings> {
  const rows = await db.select().from(appSettings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...CALC_DEFAULTS, brackets: CALC_DEFAULTS.brackets.map((b) => ({ ...b })) };
  let seeded = false;
  for (const [field, key] of NUM_KEYS) {
    const raw = map.get(key);
    if (raw === undefined) {
      await setKey(db, key, String(CALC_DEFAULTS[field] as number));
      seeded = true;
    } else {
      const n = Number(raw);
      if (!Number.isFinite(n)) throw new ApiError(500, "BAD_SETTING", `Giá trị cài đặt ${key} không phải số: ${raw}`);
      (out as unknown as Record<string, number>)[field] = n;
    }
  }
  const rawBrackets = map.get(BRACKETS_KEY);
  if (rawBrackets === undefined) {
    await setKey(db, BRACKETS_KEY, JSON.stringify(CALC_DEFAULTS.brackets));
    seeded = true;
  } else {
    try {
      const parsed = JSON.parse(rawBrackets) as PitBracket[];
      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("empty");
      out.brackets = parsed;
    } catch {
      throw new ApiError(500, "BAD_SETTING", "Biểu thuế trong cài đặt không đọc được (JSON hỏng)");
    }
  }
  void seeded;
  return out;
}

const RANGES: Partial<Record<keyof CalcSettings, [number, number]>> = {
  standardWorkdays: [1, 31], hoursPerDay: [1, 24], otCoefficient: [1, 10],
  weeklyRestDay: [0, 6], baseSalary: [0, 1000000000], regionalMinWage: [0, 1000000000],
  bhxhEmp: [0, 100], bhytEmp: [0, 100], bhtnEmp: [0, 100],
  bhxhComp: [0, 100], bhytComp: [0, 100], bhtnComp: [0, 100], unionRate: [0, 100],
  personalDeduction: [0, 1000000000], dependentDeduction: [0, 1000000000],
  annualLeaveDays: [0, 60],
};

/** Cap nhat gia tri hien hanh (chi ghi cac truong gui len) — ap dung ngay. */
export async function updateCalcSettings(
  db: DB, actor: Actor, patch: Partial<CalcSettings>,
): Promise<CalcSettings> {
  assertWritable(actor);
  const before = await getCalcSettings(db);
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const [field, key] of NUM_KEYS) {
    const v = patch[field];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isFinite(v)) {
      throw new ApiError(422, "INVALID_SETTING", `Giá trị ${field} phải là số`, field);
    }
    const range = RANGES[field];
    if (range && (v < range[0] || v > range[1])) {
      throw new ApiError(422, "INVALID_SETTING", `Giá trị ${field} phải trong khoảng ${range[0]}–${range[1]}`, field);
    }
    if (v !== before[field]) {
      await setKey(db, key, String(v));
      changes[field] = { from: before[field], to: v };
    }
  }
  if (patch.brackets !== undefined) {
    const b = patch.brackets;
    if (!Array.isArray(b) || b.length === 0
      || b.some((x) => typeof x.rate !== "number" || x.rate < 0 || x.rate > 100
        || (x.upTo !== null && (typeof x.upTo !== "number" || x.upTo <= 0)))) {
      throw new ApiError(422, "INVALID_SETTING", "Biểu thuế không hợp lệ", "brackets");
    }
    await setKey(db, BRACKETS_KEY, JSON.stringify(b));
    changes.brackets = { from: before.brackets, to: b };
  }
  if (Object.keys(changes).length > 0) {
    await writeAudit(db, actor, "CALC_SETTINGS_UPDATE", "settings", null,
      "Cập nhật cài đặt tính lương", changes);
  }
  return getCalcSettings(db);
}
