import { formatVnd, labelOf, POSITIONS, PAY_TYPES } from "@/lib/labels";

/** Du lieu phieu day du tu /api/payslips/detail (dong tien dong bang o Lat 3 + can cu giai trinh). */
export interface SlipDetailData {
  employeeId: string; code: string; fullName: string; payType: string; laborType: string;
  position: string; orgName: string;
  leaveQuota: number; leaveUsedTotal: number; leaveRemaining: number;
  insuranceRateTotal: number; taxableIncome: number; taxDeductionTotal: number; standardWorkdays: number;
  inputs: {
    W: number; S: number; H: number; P: number; U: number;
    monthlySalary: number | null; dailyRate: number | null; insuranceBase: number | null;
    dependentsCount: number; otNormal: number; otSunday: number; otHoliday: number;
    waitingDays: number; nightHours: number; halfShortfall: number; paidHolidaysNotWorked: number;
    tetBonusInMonth: number;
    allowances: { code: string; name: string; monthlyAmount: number }[];
  };
  lines: {
    congChinh: number; tienPhep: number; tienLeKhongDiLam: number;
    congThemChuNhat: number; congThemLe: number; luongChinh: number;
    tangCa: number; choViec: number; trucDem: number;
    allowances: { code: string; name: string; monthlyAmount: number; amount: number }[];
    phuCapTong: number; thuong: number; tongThuNhap: number;
    bhxhNld: number; bhytNld: number; bhtnNld: number; baoHiemNld: number;
    bhxhCty: number; bhytCty: number; bhtnCty: number; baoHiemCty: number;
    thueTncn: number; tamUngNoDauKy: number; tamUngKyNay: number; tamUngApDung: number;
    thuongTetTrongThang: number; khauTruKhac: number; thucLanh: number; tamUngNoCuoiKy: number;
  };
}

/**
 * MO HINH HIEN THI PHIEU — NGUON NOI DUNG DUY NHAT (QC-L4-02):
 * man hinh, ban in/PDF va anh PNG deu doc tu day; PNG chi khac cach ve, khong khac noi dung.
 * Moi dong tien kem can cu x don gia/he so de nguoi nhan tu kiem tra (ban chi tiet Muc 3).
 */
export type SlipLine =
  | { kind: "org"; text: string }
  | { kind: "title"; text: string }
  | { kind: "text"; text: string }
  | { kind: "section"; text: string }
  | { kind: "row"; label: string; basis?: string; amount: number; negative?: boolean }
  | { kind: "total"; label: string; amount: number }
  | { kind: "note"; text: string }
  | { kind: "footer"; text: string };

export function buildSlipLines(d: SlipDetailData, month: string): SlipLine[] {
  const inp = d.inputs;
  const L = d.lines;
  const dailyWage = d.payType === "cong_nhat" ? (inp.dailyRate ?? 0) : (inp.monthlySalary ?? 0) / d.standardWorkdays;
  const hourly = dailyWage / 8;
  const [y, m] = month.split("-");
  const out: SlipLine[] = [];
  if (d.orgName) out.push({ kind: "org", text: d.orgName });
  out.push({ kind: "title", text: `PHIẾU LƯƠNG THÁNG ${m}/${y}` });
  out.push({
    kind: "text",
    text: `Họ tên: ${d.fullName} · Mã NV: ${d.code} · Chức vụ: ${labelOf(POSITIONS, d.position)} · Hình thức: ${labelOf(PAY_TYPES, d.payType)}`
      + (d.payType === "cong_nhat" ? ` · Đơn giá ngày: ${formatVnd(inp.dailyRate)}` : ` · Lương tháng: ${formatVnd(inp.monthlySalary)}`),
  });
  out.push({ kind: "section", text: "Phần công" });
  out.push({
    kind: "text",
    text: `Ngày công thường: ${inp.W} · Làm chủ nhật: ${inp.S} · Làm lễ: ${inp.H} · Ngày phép đã dùng tháng này: ${inp.P} (quỹ phép năm ${d.leaveQuota} ngày, còn lại ${d.leaveRemaining}) · Ngày không lương: ${inp.U} · Tăng ca: ${inp.otNormal} giờ thường / ${inp.otSunday} giờ CN / ${inp.otHoliday} giờ lễ · Chờ việc: ${inp.waitingDays} ngày · Trực đêm: ${inp.nightHours} giờ`,
  });
  out.push({ kind: "section", text: "Thu nhập" });
  out.push({
    kind: "row", label: "Lương chính", amount: L.congChinh,
    basis: d.payType === "cong_nhat"
      ? `${inp.W} công × ${formatVnd(dailyWage)} + ${inp.S} CN × 200% + ${inp.H} lễ × 300%`
      : `lương tháng − ${formatVnd((inp.monthlySalary ?? 0) / d.standardWorkdays)} × ${inp.U + inp.halfShortfall} ngày trừ`,
  });
  if (L.tienPhep > 0) out.push({ kind: "row", label: "Tiền ngày phép", basis: `${inp.P} ngày × ${formatVnd(dailyWage)}`, amount: L.tienPhep });
  if (L.tienLeKhongDiLam > 0) out.push({ kind: "row", label: "Tiền ngày lễ không đi làm", basis: `${inp.paidHolidaysNotWorked} ngày × ${formatVnd(dailyWage)}`, amount: L.tienLeKhongDiLam });
  if (L.congThemChuNhat > 0) out.push({ kind: "row", label: "Làm chủ nhật", basis: `${inp.S} ngày × ${formatVnd(dailyWage)} × 200%`, amount: L.congThemChuNhat });
  if (L.congThemLe > 0) out.push({ kind: "row", label: "Làm ngày lễ", basis: `${inp.H} ngày × ${formatVnd(dailyWage)} × 300%`, amount: L.congThemLe });
  out.push({ kind: "row", label: "Tăng ca", basis: `đơn giá giờ ${formatVnd(Math.round(hourly))} × giờ × 150%/200%/300%`, amount: L.tangCa });
  out.push({ kind: "row", label: "Chờ việc", basis: `${inp.waitingDays} ngày × ${formatVnd(dailyWage)} × 50%`, amount: L.choViec });
  out.push({ kind: "row", label: "Trực đêm", basis: `${inp.nightHours} giờ × ${formatVnd(Math.round(hourly))} × 1,5`, amount: L.trucDem });
  for (const a of L.allowances) {
    out.push({
      kind: "row", label: `Phụ cấp ${a.name}`, amount: a.amount,
      basis: `tháng ${formatVnd(a.monthlyAmount)} ÷ ${d.standardWorkdays} × ${inp.W + inp.S + inp.H} công`,
    });
  }
  if (L.thuong > 0) out.push({ kind: "row", label: "Thưởng trong kỳ", amount: L.thuong });
  out.push({ kind: "total", label: "TỔNG THU NHẬP", amount: L.tongThuNhap });
  out.push({ kind: "section", text: "Các khoản trừ" });
  out.push({
    kind: "row", label: "Bảo hiểm người lao động", negative: true, amount: L.baoHiemNld,
    basis: `căn cứ ${formatVnd(inp.insuranceBase)} × ${d.insuranceRateTotal}%`,
  });
  out.push({
    kind: "row", label: "Thuế thu nhập cá nhân", negative: true, amount: L.thueTncn,
    basis: `thu nhập chịu thuế ${formatVnd(d.taxableIncome)} − giảm trừ ${formatVnd(d.taxDeductionTotal)} gồm bản thân + ${inp.dependentsCount} người phụ thuộc`,
  });
  if (L.thuongTetTrongThang > 0) {
    out.push({
      kind: "note",
      text: `Thưởng Tết trả trong tháng này ${formatVnd(L.thuongTetTrongThang)} đã cộng vào thu nhập tính thuế ở dòng thuế trên (phiếu thưởng Tết phát riêng, không cộng vào thực lãnh tháng).`,
    });
  }
  out.push({
    kind: "row", label: "Tạm ứng trừ kỳ này", negative: true, amount: L.tamUngApDung,
    basis: `nợ đầu kỳ ${formatVnd(L.tamUngNoDauKy)} + ứng trong kỳ ${formatVnd(L.tamUngKyNay)}`,
  });
  if (L.khauTruKhac > 0) out.push({ kind: "row", label: "Khấu trừ khác", negative: true, amount: L.khauTruKhac });
  out.push({ kind: "total", label: "THỰC LÃNH", amount: L.thucLanh });
  if (L.tamUngNoCuoiKy > 0) out.push({ kind: "row", label: "Tạm ứng còn nợ — chuyển trừ kỳ sau", amount: L.tamUngNoCuoiKy });
  out.push({ kind: "note", text: `Thông tin thêm (không trừ vào lương): bảo hiểm công ty đóng cho bạn kỳ này ${formatVnd(L.baoHiemCty)}.` });
  out.push({ kind: "footer", text: "Bản quyền thuộc DNME" });
  return out;
}
