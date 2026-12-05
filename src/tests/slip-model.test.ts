import { describe, it, expect } from "vitest";
import { buildSlipLines, type SlipDetailData } from "@/features/payslips/slip-model";
import { slipTextLines } from "@/features/payslips/slip-image";

/**
 * QC-L4-02: anh PNG phai dung CUNG noi dung phieu chuan — kiem o muc mo hinh du lieu:
 * tap dong sinh anh = tap dong cua phieu chuan, gom can cu luong chinh / tang ca / thue.
 */
const detail: SlipDetailData = {
  employeeId: "e1", code: "NV01", fullName: "Người Có Đủ Căn Cứ", payType: "cong_nhat", laborType: "chinh_thuc",
  position: "cong_nhan", orgName: "",
  leaveQuota: 12, leaveUsedTotal: 3, leaveRemaining: 9,
  insuranceRateTotal: 10.5, taxableIncome: 13_450_000, taxDeductionTotal: 21_700_000, standardWorkdays: 26,
  inputs: {
    W: 20, S: 2, H: 1, P: 1, U: 0,
    monthlySalary: null, dailyRate: 500_000, insuranceBase: 10_000_000,
    dependentsCount: 1, otNormal: 4, otSunday: 2, otHoliday: 0,
    waitingDays: 1, nightHours: 2, halfShortfall: 0, paidHolidaysNotWorked: 0, tetBonusInMonth: 0,
    allowances: [{ code: "an_trua", name: "Ăn trưa", monthlyAmount: 1_300_000 }],
  },
  lines: {
    congChinh: 12_500_000, tienPhep: 500_000, tienLeKhongDiLam: 0,
    congThemChuNhat: 0, congThemLe: 0, luongChinh: 13_000_000,
    tangCa: 687_500, choViec: 250_000, trucDem: 187_500,
    allowances: [{ code: "an_trua", name: "Ăn trưa", monthlyAmount: 1_300_000, amount: 1_150_000 }],
    phuCapTong: 1_150_000, thuong: 0, tongThuNhap: 15_275_000,
    bhxhNld: 800_000, bhytNld: 150_000, bhtnNld: 100_000, baoHiemNld: 1_050_000,
    bhxhCty: 1_750_000, bhytCty: 300_000, bhtnCty: 100_000, baoHiemCty: 2_150_000,
    thueTncn: 0, tamUngNoDauKy: 0, tamUngKyNay: 1_000_000, tamUngApDung: 1_000_000,
    thuongTetTrongThang: 0, khauTruKhac: 0, thucLanh: 13_225_000, tamUngNoCuoiKy: 0,
  },
};

describe("QC-L4-02 — một mô hình hiển thị duy nhất cho phiếu chuẩn và ảnh PNG", () => {
  const model = buildSlipLines(detail, "2026-11");
  const rows = model.filter((l) => l.kind === "row" || l.kind === "total");

  it("lương chính tách rõ phần chủ nhật/lễ trong căn cứ — không gộp", () => {
    const main = rows.find((l) => l.kind === "row" && l.label === "Lương chính") as { basis?: string };
    expect(main.basis).toContain("20 công × 500.000đ");
    expect(main.basis).toContain("2 CN × 200%");
    expect(main.basis).toContain("1 lễ × 300%");
  });

  it("tăng ca và thuế có đủ căn cứ (đơn giá giờ; thu nhập chịu thuế + giảm trừ + phụ thuộc)", () => {
    const ot = rows.find((l) => l.kind === "row" && l.label === "Tăng ca") as { basis?: string };
    expect(ot.basis).toContain("đơn giá giờ 62.500đ");
    const tax = rows.find((l) => l.kind === "row" && l.label === "Thuế thu nhập cá nhân") as { basis?: string };
    expect(tax.basis).toContain("thu nhập chịu thuế 13.450.000đ");
    expect(tax.basis).toContain("giảm trừ 21.700.000đ");
    expect(tax.basis).toContain("1 người phụ thuộc");
    const ins = rows.find((l) => l.kind === "row" && l.label === "Bảo hiểm người lao động") as { basis?: string };
    expect(ins.basis).toContain("căn cứ 10.000.000đ × 10.5%");
  });

  it("tập dòng chữ sinh ảnh PNG = tập dòng của mô hình phiếu chuẩn (đủ dòng, đủ căn cứ, đủ số tiền)", () => {
    const texts = slipTextLines(detail, "2026-11");
    expect(texts).toHaveLength(model.length);
    for (const line of model) {
      if (line.kind === "row") {
        const t = texts.find((x) => x.startsWith(line.label));
        expect(t, `thiếu dòng ${line.label} trong ảnh`).toBeTruthy();
        if (line.basis) expect(t).toContain(line.basis);
        expect(t).toContain(line.amount.toLocaleString("vi-VN").replace(/,/g, "."));
      }
      if (line.kind === "total") {
        const t = texts.find((x) => x.startsWith(line.label));
        expect(t).toBeTruthy();
      }
      if (line.kind === "text" || line.kind === "section" || line.kind === "title" || line.kind === "footer" || line.kind === "note" || line.kind === "org") {
        expect(texts).toContain(line.text);
      }
    }
  });
});
