import { formatVnd, labelOf, POSITIONS, PAY_TYPES } from "@/lib/labels";
import { moneyToWords } from "@/lib/number-words";

/** Du lieu phieu day du tu /api/payslips/detail (dong tien dong bang + can cu giai trinh). */
export interface SlipDetailData {
  employeeId: string; code: string; fullName: string; payType: string; laborType: string;
  position: string; orgName: string;
  startDate: string; taxCode: string | null; bankName: string | null; bankAccount: string | null;
  leaveQuota: number; leaveUsedTotal: number; leaveRemaining: number;
  insuranceRateTotal: number; taxableIncome: number; taxDeductionTotal: number; standardWorkdays: number;
  inputs: {
    payType: string; laborType: string;
    monthlySalary: number | null; dailyRate: number | null; insuranceBase: number | null;
    dependentsCount: number;
    lv: number; P: number; kl: number; L: number;
    otHours: number; waitingDays: number; nightHours: number;
    advancesTotal: number; advanceDebtIn: number; tetBonusInMonth: number;
    standardWorkdays: number; hoursPerDay: number; otCoefficient: number;
    bhxhEmp: number; bhytEmp: number; bhtnEmp: number;
    bhxhComp?: number; bhytComp?: number; bhtnComp?: number; unionRate?: number;
    personalDeduction: number; dependentDeduction: number;
    legacyFormat?: boolean; // phieu dinh dang khung cu da chuan hoa luc doc (Delta DK-2-D1)
    allowances: { code: string; name: string; monthlyAmount: number; group: "chiu_thue" | "khong_thue" }[];
  };
  lines: {
    luongCong: number;
    phuCapChiuThue: number; phuCapKhongThue: number;
    allowances: { code: string; name: string; monthlyAmount: number; group: "chiu_thue" | "khong_thue" }[];
    tienTangCa: number; tangCaMienThue: number;
    choViec: number; trucDem: number; thuong: number; tongThuNhap: number;
    insured: boolean;
    bhxhNld: number; bhytNld: number; bhtnNld: number; baoHiemNld: number;
    bhxhCty: number; bhytCty: number; bhtnCty: number; congDoanCty: number; baoHiemCty: number;
    tongChiPhiCongTy: number;
    thuNhapChiuThue: number; thuNhapTinhThue: number; thueTncn: number;
    tamUngNoDauKy: number; tamUngKyNay: number; tamUngApDung: number;
    thuongTetTrongThang: number; khauTruKhac: number; thucLanh: number; tamUngNoCuoiKy: number;
  };
}

/**
 * MO HINH HIEN THI PHIEU — NGUON NOI DUNG DUY NHAT (QC-L4-02):
 * man hinh, ban in/PDF va anh PNG deu doc tu day; PNG chi khac cach ve.
 * Noi dung theo SPEC-KHUNG-TINH-MOI Muc 5 (khung tinh moi, Thay doi so 3):
 * tom tat cong o dau · A thu nhap · B khau tru · THUC LINH + bang chu ·
 * khung Cach tinh thue · khung Phan doanh nghiep dong. KHONG dong ky ten.
 */
export type SlipLine =
  | { kind: "org"; text: string }
  | { kind: "title"; text: string }
  | { kind: "text"; text: string }
  | { kind: "tiles"; text: string; items: { label: string; value: string; strong?: boolean }[] }
  | { kind: "section"; text: string; framed?: boolean }
  | { kind: "row"; label: string; basis?: string; amount: number; negative?: boolean }
  | { kind: "total"; label: string; amount: number }
  | { kind: "note"; text: string }
  | { kind: "footer"; text: string };

const fmtDays = (n: number) => (Number.isInteger(n) ? String(n) : String(n).replace(".", ","));

/**
 * BO CHUYEN DOI LUC DOC (Delta DK-2-D1 — phan quyet QC QC-PHAN-QUYET-GOI-DK2):
 * phieu dong bang o DINH DANG KHUNG CU (truoc Thay doi so 3: lines.luongChinh,
 * inputs W/S/H/otNormal...) duoc chuan hoa sang mo hinh hien thi hien tai ngay
 * khi doc. DU LIEU DONG BANG KHONG BI SUA. Truong khung cu that su khong co
 * (ti le %, giam tru, thu nhap tinh thue) thi de 0 va nhanh legacyFormat trong
 * buildSlipLines se KHONG in chung ra — tuyet doi khong bia so, khong dung cau
 * chu mac dinh thay cho du lieu khong doc duoc.
 */
export function adaptLegacySlipData<T extends { inputs: unknown; lines: unknown }>(slip: T): T {
  const inp = slip.inputs as Record<string, unknown>;
  const lin = slip.lines as Record<string, unknown>;
  if (typeof lin.luongChinh !== "number" || typeof lin.luongCong === "number") return slip;
  const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const inpAllowances = Array.isArray(inp.allowances) ? (inp.allowances as Record<string, unknown>[]) : [];
  const taxableByCode = new Map<string, boolean>();
  for (const a of inpAllowances) taxableByCode.set(String(a.code), a.taxable !== false);
  const groupOf = (code: unknown): "chiu_thue" | "khong_thue" =>
    (taxableByCode.get(String(code)) === false ? "khong_thue" : "chiu_thue");
  const linAllowances = (Array.isArray(lin.allowances) ? (lin.allowances as Record<string, unknown>[]) : [])
    .map((a) => ({
      code: String(a.code), name: String(a.name),
      // So DA TRA that cua khung cu nam o truong amount (muc danh nghia monthlyAmount khac)
      monthlyAmount: num(a.amount),
      group: groupOf(a.code),
    }));
  const sumGroup = (g: "chiu_thue" | "khong_thue") =>
    linAllowances.filter((a) => a.group === g).reduce((s, a) => s + a.monthlyAmount, 0);
  const baoHiemNld = num(lin.baoHiemNld);
  const baoHiemCty = num(lin.baoHiemCty);
  const inputs = {
    payType: inp.payType as string, laborType: String(inp.laborType ?? ""),
    monthlySalary: (inp.monthlySalary as number | null) ?? null,
    dailyRate: (inp.dailyRate as number | null) ?? null,
    insuranceBase: (inp.insuranceBase as number | null) ?? null,
    dependentsCount: num(inp.dependentsCount),
    lv: num(inp.W) + num(inp.S) + num(inp.H),
    P: num(inp.P), kl: num(inp.U), L: num(inp.paidHolidaysNotWorked),
    otHours: num(inp.otNormal) + num(inp.otSunday) + num(inp.otHoliday),
    waitingDays: num(inp.waitingDays), nightHours: num(inp.nightHours),
    allowances: inpAllowances.map((a) => ({
      code: String(a.code), name: String(a.name), monthlyAmount: num(a.monthlyAmount),
      group: groupOf(a.code),
    })),
    bonus: 0, otherDeductions: 0, advancesTotal: 0, advanceDebtIn: 0,
    tetBonusInMonth: num(inp.tetBonusInMonth),
    // Cong chuan 26 ngay + 8 gio/ngay la luat khoa cung cua khung cu — khong phai so bia.
    standardWorkdays: 26, hoursPerDay: 8, otCoefficient: 0,
    // Khung cu khong luu ti le % va giam tru: de 0, nhanh legacy khong in ra.
    bhxhEmp: 0, bhytEmp: 0, bhtnEmp: 0,
    personalDeduction: 0, dependentDeduction: 0,
    legacyFormat: true,
  };
  const lines = {
    luongCong: num(lin.luongChinh),
    phuCapChiuThue: sumGroup("chiu_thue"), phuCapKhongThue: sumGroup("khong_thue"),
    allowances: linAllowances,
    tienTangCa: num(lin.tangCa), tangCaMienThue: 0,
    choViec: num(lin.choViec), trucDem: num(lin.trucDem),
    thuong: num(lin.thuong), tongThuNhap: num(lin.tongThuNhap),
    // Chi noi «khong dong bao hiem» khi dong BH cua phieu that su bang 0 (Delta DK-2-D1 muc 2)
    insured: baoHiemNld > 0 || baoHiemCty > 0,
    bhxhNld: num(lin.bhxhNld), bhytNld: num(lin.bhytNld), bhtnNld: num(lin.bhtnNld), baoHiemNld,
    bhxhCty: num(lin.bhxhCty), bhytCty: num(lin.bhytCty), bhtnCty: num(lin.bhtnCty),
    congDoanCty: 0, baoHiemCty,
    tongChiPhiCongTy: num(lin.tongThuNhap) + baoHiemCty,
    thuNhapChiuThue: 0, thuNhapTinhThue: 0, thueTncn: num(lin.thueTncn),
    tamUngNoDauKy: num(lin.tamUngNoDauKy), tamUngKyNay: num(lin.tamUngKyNay), tamUngApDung: num(lin.tamUngApDung),
    thuongTetTrongThang: num(lin.thuongTetTrongThang),
    khauTruKhac: num(lin.khauTruKhac), thucLanh: num(lin.thucLanh), tamUngNoCuoiKy: num(lin.tamUngNoCuoiKy),
  };
  return { ...slip, inputs, lines } as T;
}

export function buildSlipLines(d: SlipDetailData, month: string): SlipLine[] {
  const inp = d.inputs;
  const L = d.lines;
  const legacy = inp.legacyFormat === true; // phieu khung cu da chuan hoa luc doc (DK-2-D1)
  const std = inp.standardWorkdays || d.standardWorkdays;
  const dailyWage = d.payType === "cong_nhat" ? (inp.dailyRate ?? 0) : (inp.monthlySalary ?? 0) / std;
  const hourly = dailyWage / (inp.hoursPerDay || 8);
  const hl = inp.lv + inp.P + inp.L;
  const [y, m] = month.split("-");
  const out: SlipLine[] = [];
  if (d.orgName) out.push({ kind: "org", text: d.orgName });
  out.push({ kind: "title", text: `PHIẾU LƯƠNG THÁNG ${m}/${y}` });
  out.push({ kind: "text", text: `Số phiếu: ${d.code}/${month} · Kỳ lương: tháng ${m}/${y}` });
  out.push({
    kind: "text",
    text: `Họ tên: ${d.fullName} · Mã NV: ${d.code} · Chức vụ: ${labelOf(POSITIONS, d.position)} · Ngày vào làm: ${d.startDate}`
      + (d.taxCode ? ` · Mã số thuế: ${d.taxCode}` : "")
      + (d.bankName || d.bankAccount ? ` · Ngân hàng: ${d.bankName ?? ""} · STK: ${d.bankAccount ?? ""}` : ""),
  });
  out.push({
    kind: "text",
    text: `Hình thức: ${labelOf(PAY_TYPES, d.payType)}`
      + (d.payType === "cong_nhat" ? ` · Đơn giá ngày: ${formatVnd(inp.dailyRate)}` : ` · Lương tháng: ${formatVnd(inp.monthlySalary)}`)
      + (inp.insuranceBase ? ` · Lương đóng bảo hiểm: ${formatVnd(inp.insuranceBase)}` : " · Không đóng bảo hiểm"),
  });
  // Hang o tom tat cong (Muc 5): dai o — Cong huong luong (hl) to dam.
  // Truong text giu nguyen cau tom tat de ban anh PNG in cung mot noi dung.
  out.push({
    kind: "tiles",
    text: `Công chuẩn: ${std} · Công thực tế: ${fmtDays(inp.lv)} · Phép + Lễ: ${fmtDays(inp.P + inp.L)} (phép ${fmtDays(inp.P)} · lễ ${fmtDays(inp.L)}) · Nghỉ không lương: ${fmtDays(inp.kl)} · Giờ làm thêm: ${fmtDays(inp.otHours)} giờ`
      + (inp.waitingDays ? ` · Chờ việc: ${fmtDays(inp.waitingDays)} ngày` : "")
      + (inp.nightHours ? ` · Trực đêm: ${fmtDays(inp.nightHours)} giờ` : ""),
    items: [
      { label: "Công chuẩn", value: `${std}` },
      { label: "Công thực tế", value: fmtDays(inp.lv) },
      { label: "Phép + Lễ", value: fmtDays(inp.P + inp.L) },
      { label: "Nghỉ không lương", value: fmtDays(inp.kl) },
      { label: "Giờ làm thêm", value: `${fmtDays(inp.otHours)} giờ` },
      ...(inp.waitingDays ? [{ label: "Chờ việc", value: `${fmtDays(inp.waitingDays)} ngày` }] : []),
      ...(inp.nightHours ? [{ label: "Trực đêm", value: `${fmtDays(inp.nightHours)} giờ` }] : []),
      { label: "Công hưởng lương", value: fmtDays(hl), strong: true },
    ],
  });

  out.push({ kind: "section", text: "A — Thu nhập" });
  out.push({
    kind: "row", label: "Lương theo ngày công", amount: L.luongCong,
    basis: legacy
      ? "khung tính cũ — lương chính (gồm công chính, phép, lễ và công thêm chủ nhật/lễ)"
      : d.payType === "cong_nhat"
        ? `đơn giá ngày ${formatVnd(inp.dailyRate)} × ${fmtDays(hl)} công`
        : `lương tháng ${formatVnd(inp.monthlySalary)} ÷ ${std} công × ${fmtDays(hl)} công`,
  });
  const taxableNames = L.allowances.filter((a) => a.group === "chiu_thue").map((a) => a.name).join(" + ");
  const nonTaxNames = L.allowances.filter((a) => a.group === "khong_thue").map((a) => a.name).join(" + ");
  if (L.phuCapChiuThue > 0 || taxableNames) {
    out.push({ kind: "row", label: "Phụ cấp chịu thuế", amount: L.phuCapChiuThue, basis: taxableNames || undefined });
  }
  if (L.phuCapKhongThue > 0 || nonTaxNames) {
    out.push({ kind: "row", label: "Phụ cấp không chịu thuế", amount: L.phuCapKhongThue, basis: nonTaxNames || undefined });
  }
  out.push({
    kind: "row", label: "Tiền làm thêm giờ", amount: L.tienTangCa,
    basis: legacy
      ? "khung tính cũ — hệ số riêng cho ngày thường, chủ nhật và ngày lễ"
      : `${fmtDays(inp.otHours)} giờ × đơn giá giờ ${formatVnd(Math.round(hourly))} × hệ số ${String(inp.otCoefficient).replace(".", ",")}`,
  });
  if (L.choViec > 0) out.push({ kind: "row", label: "Tiền chờ việc", basis: `${fmtDays(inp.waitingDays)} ngày × ${formatVnd(dailyWage)} × 50%`, amount: L.choViec });
  if (L.trucDem > 0) out.push({ kind: "row", label: "Tiền trực đêm", basis: `${fmtDays(inp.nightHours)} giờ × ${formatVnd(Math.round(hourly))} × 1,5`, amount: L.trucDem });
  if (L.thuong > 0) out.push({ kind: "row", label: "Thưởng", amount: L.thuong });
  out.push({ kind: "total", label: "Tổng thu nhập (A)", amount: L.tongThuNhap });

  out.push({ kind: "section", text: "B — Khấu trừ" });
  if (L.insured) {
    const baseNote = `căn cứ ${formatVnd(inp.insuranceBase)}`;
    // Phieu khung cu khong luu ti le %: chi in can cu, khong in % khong doc duoc (DK-2-D1).
    const rate = (r: number) => (legacy ? "" : ` × ${String(r).replace(".", ",")}%`);
    out.push({ kind: "row", label: "BHXH", negative: true, amount: L.bhxhNld, basis: `${baseNote}${rate(inp.bhxhEmp)}` });
    out.push({ kind: "row", label: "BHYT", negative: true, amount: L.bhytNld, basis: `${baseNote}${rate(inp.bhytEmp)}` });
    out.push({ kind: "row", label: "BHTN", negative: true, amount: L.bhtnNld, basis: `${baseNote}${rate(inp.bhtnEmp)}` });
  } else {
    out.push({ kind: "note", text: "Tháng này không đóng bảo hiểm (không có căn cứ đóng, hoặc nghỉ không lương từ 14 ngày trở lên)." });
  }
  out.push({
    kind: "row", label: "Thuế thu nhập cá nhân", negative: true, amount: L.thueTncn,
    basis: legacy ? undefined : "xem khung «Cách tính thuế»",
  });
  out.push({
    kind: "row", label: "Tạm ứng", negative: true, amount: L.tamUngApDung,
    basis: `nợ đầu kỳ ${formatVnd(L.tamUngNoDauKy)} + ứng trong kỳ ${formatVnd(L.tamUngKyNay)}`,
  });
  if (L.khauTruKhac > 0) out.push({ kind: "row", label: "Khấu trừ khác", negative: true, amount: L.khauTruKhac });
  const tongB = L.baoHiemNld + L.thueTncn + L.tamUngApDung + L.khauTruKhac;
  out.push({ kind: "total", label: "Tổng khấu trừ (B)", amount: tongB });
  out.push({ kind: "total", label: "THỰC LĨNH (A − B)", amount: L.thucLanh });
  out.push({ kind: "note", text: `Bằng chữ: ${moneyToWords(L.thucLanh)}.` });
  if (L.tamUngNoCuoiKy > 0) out.push({ kind: "row", label: "Nợ tạm ứng — chuyển trừ kỳ sau", amount: L.tamUngNoCuoiKy });

  // Phieu khung cu khong luu cac dong suy ra cua khung thue (thu nhap chiu thue /
  // giam tru / thu nhap tinh thue): bo qua ca khung — khong in so khong doc duoc.
  if (!legacy) {
    out.push({ kind: "section", text: "Cách tính thuế", framed: true });
    out.push({ kind: "row", label: "Thu nhập chịu thuế", amount: L.thuNhapChiuThue, basis: "tổng thu nhập − phụ cấp không chịu thuế − phần phụ cấp tăng ca được miễn" });
    out.push({ kind: "row", label: "Giảm trừ bản thân", amount: inp.personalDeduction });
    out.push({ kind: "row", label: "Giảm trừ người phụ thuộc", amount: inp.dependentDeduction * inp.dependentsCount, basis: `${inp.dependentsCount} người × ${formatVnd(inp.dependentDeduction)}` });
    out.push({ kind: "row", label: "Bảo hiểm bắt buộc (phần NLĐ)", amount: L.baoHiemNld });
    out.push({ kind: "row", label: "Thu nhập tính thuế", amount: L.thuNhapTinhThue });
    out.push({ kind: "row", label: "Thuế phải nộp", amount: L.thueTncn });
    if (L.thuongTetTrongThang > 0) {
      out.push({
        kind: "note",
        text: `Thưởng Tết trả trong tháng này ${formatVnd(L.thuongTetTrongThang)} đã cộng vào thu nhập chịu thuế ở khung trên (phiếu thưởng Tết phát riêng, không cộng vào thực lĩnh tháng).`,
      });
    }
  }

  out.push({ kind: "section", text: "Phần doanh nghiệp đóng", framed: true });
  if (L.insured) {
    const pct = (r?: number) => (r != null ? ` × ${String(r).replace(".", ",")}%` : "");
    const baseNote = `căn cứ ${formatVnd(inp.insuranceBase)}`;
    out.push({ kind: "row", label: "BHXH (doanh nghiệp)", amount: L.bhxhCty, basis: `${baseNote}${pct(inp.bhxhComp)}` });
    out.push({ kind: "row", label: "BHYT (doanh nghiệp)", amount: L.bhytCty, basis: `${baseNote}${pct(inp.bhytComp)}` });
    out.push({ kind: "row", label: "BHTN (doanh nghiệp)", amount: L.bhtnCty, basis: `${baseNote}${pct(inp.bhtnComp)}` });
    // Khung cu chua co dong kinh phi cong doan: bo qua dong nay o phieu cu (DK-2-D1).
    if (!legacy) {
      out.push({ kind: "row", label: "Kinh phí công đoàn", amount: L.congDoanCty, basis: `${baseNote}${pct(inp.unionRate)}` });
    }
  } else {
    out.push({ kind: "note", text: "Tháng này doanh nghiệp không đóng bảo hiểm cho người này (cùng điều kiện ở mục B)." });
  }
  out.push({ kind: "total", label: "Tổng chi phí doanh nghiệp", amount: L.tongChiPhiCongTy });
  out.push({ kind: "footer", text: "Bản quyền thuộc DNME" });
  return out;
}
