export const LABOR_TYPES = [
  { value: "van_phong", label: "Văn phòng" },
  { value: "chinh_thuc", label: "Thợ chính thức" },
  { value: "thoi_vu", label: "Thợ thời vụ" },
] as const;
export const POSITIONS = [
  { value: "giam_doc", label: "Giám đốc" },
  { value: "truong_phong", label: "Trưởng phòng" },
  { value: "ky_su", label: "Kỹ sư" },
  { value: "doi_truong", label: "Đội trưởng" },
  { value: "cong_nhan", label: "Công nhân" },
] as const;
export const PAY_TYPES = [
  { value: "luong_thang", label: "Lương tháng" },
  { value: "cong_nhat", label: "Công nhật" },
] as const;
export const MONEY_FIELDS = [
  { value: "monthly_salary", label: "Lương tháng" },
  { value: "daily_rate", label: "Đơn giá ngày công" },
  { value: "insurance_base", label: "Căn cứ đóng bảo hiểm" },
] as const;
export function labelOf(list: readonly { value: string; label: string }[], v: string): string {
  return list.find((x) => x.value === v)?.label ?? v;
}
/** Che CCCD: chi lo 3 ky tu cuoi. */
export function maskCccd(cccd: string | null): string | null {
  if (!cccd) return null;
  if (cccd.length <= 3) return "***";
  return "*".repeat(cccd.length - 3) + cccd.slice(-3);
}
export function formatVnd(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("vi-VN").format(n) + "đ";
}
export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
