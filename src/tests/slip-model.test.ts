import { describe, it, expect } from "vitest";
import { buildSlipLines, type SlipDetailData } from "@/features/payslips/slip-model";
import { slipTextLines } from "@/features/payslips/slip-image";
import { moneyToWords } from "@/lib/number-words";

/**
 * Phieu theo SPEC-KHUNG-TINH-MOI Muc 5 (Thay doi so 3) + QC-L4-02 (mot mo hinh
 * hien thi duy nhat): kiem cau truc phieu moi tren so lieu cua Ca A (Muc 7) —
 * tom tat cong o dau · A thu nhap · B khau tru · thuc linh + bang chu ·
 * khung Cach tinh thue · khung Phan doanh nghiep dong · KHONG dong ky ten.
 * Anh PNG dung cung tap dong cua mo hinh phieu chuan.
 */
const detail: SlipDetailData = {
  employeeId: "e1", code: "NV01", fullName: "Người Ca A", payType: "luong_thang", laborType: "chinh_thuc",
  position: "ky_su", orgName: "",
  startDate: "2026-01-05", taxCode: "0123456789", bankName: "Vietcombank", bankAccount: "1234567890",
  leaveQuota: 12, leaveUsedTotal: 0, leaveRemaining: 12,
  insuranceRateTotal: 10.5, taxableIncome: 16_721_154, taxDeductionTotal: 21_700_000, standardWorkdays: 26,
  inputs: {
    payType: "luong_thang", laborType: "chinh_thuc",
    monthlySalary: 15_000_000, dailyRate: null, insuranceBase: 10_000_000,
    dependentsCount: 1,
    lv: 26, P: 0, kl: 0, L: 0, otHours: 10, waitingDays: 0, nightHours: 0,
    advancesTotal: 0, advanceDebtIn: 0, tetBonusInMonth: 0,
    standardWorkdays: 26, hoursPerDay: 8, otCoefficient: 1.5,
    bhxhEmp: 8, bhytEmp: 1.5, bhtnEmp: 1,
    bhxhComp: 17.5, bhytComp: 3, bhtnComp: 1, unionRate: 2,
    personalDeduction: 15_500_000, dependentDeduction: 6_200_000,
    allowances: [
      { code: "xang_xe", name: "Xăng xe", monthlyAmount: 1_000_000, group: "chiu_thue" },
      { code: "an_trua", name: "Ăn trưa", monthlyAmount: 730_000, group: "khong_thue" },
    ],
  },
  lines: {
    luongCong: 15_000_000,
    phuCapChiuThue: 1_000_000, phuCapKhongThue: 730_000,
    allowances: [
      { code: "xang_xe", name: "Xăng xe", monthlyAmount: 1_000_000, group: "chiu_thue" },
      { code: "an_trua", name: "Ăn trưa", monthlyAmount: 730_000, group: "khong_thue" },
    ],
    tienTangCa: 1_081_731, tangCaMienThue: 360_577,
    choViec: 0, trucDem: 0, thuong: 0, tongThuNhap: 17_811_731,
    insured: true,
    bhxhNld: 800_000, bhytNld: 150_000, bhtnNld: 100_000, baoHiemNld: 1_050_000,
    bhxhCty: 1_750_000, bhytCty: 300_000, bhtnCty: 100_000, congDoanCty: 200_000, baoHiemCty: 2_150_000,
    tongChiPhiCongTy: 20_161_731,
    thuNhapChiuThue: 16_721_154, thuNhapTinhThue: 0, thueTncn: 0,
    tamUngNoDauKy: 0, tamUngKyNay: 0, tamUngApDung: 0,
    thuongTetTrongThang: 0, khauTruKhac: 0, thucLanh: 16_761_731, tamUngNoCuoiKy: 0,
  },
};

describe("Phieu mau moi (SPEC Muc 5) tren so lieu Ca A", () => {
  const model = buildSlipLines(detail, "2026-11");
  const rows = model.filter((l) => l.kind === "row" || l.kind === "total");
  const texts = model.map((l) => ("text" in l ? l.text : "label" in l ? l.label : ""));

  it("dai o tom tat cong o dau phieu: cong chuan / thuc te / phep+le / khong luong / gio them / cong huong luong to dam", () => {
    const tiles = model.find((l) => l.kind === "tiles");
    expect(tiles).toBeTruthy();
    if (tiles?.kind === "tiles") {
      // Ban chu (anh PNG) giu nguyen cau tom tat day du
      expect(tiles.text).toContain("Công chuẩn: 26");
      expect(tiles.text).toContain("Công thực tế: 26");
      expect(tiles.text).toContain("Nghỉ không lương: 0");
      expect(tiles.text).toContain("Giờ làm thêm: 10 giờ");
      const byLabel = new Map(tiles.items.map((t) => [t.label, t]));
      expect(byLabel.get("Công chuẩn")?.value).toBe("26");
      expect(byLabel.get("Công thực tế")?.value).toBe("26");
      expect(byLabel.get("Phép + Lễ")?.value).toBe("0");
      expect(byLabel.get("Giờ làm thêm")?.value).toBe("10 giờ");
      const hl = byLabel.get("Công hưởng lương");
      expect(hl?.value).toBe("26");
      expect(hl?.strong).toBe(true);
    }
    // Dai o nam truoc muc A
    const idxTiles = model.findIndex((l) => l.kind === "tiles");
    const idxA = model.findIndex((l) => l.kind === "section" && l.text.startsWith("A —"));
    expect(idxTiles).toBeGreaterThan(-1);
    expect(idxTiles).toBeLessThan(idxA);
  });

  it("A thu nhap gom nhom: luong cong + phu cap chiu thue / khong chiu thue + tang ca mot he so", () => {
    const luong = rows.find((l) => l.kind === "row" && l.label === "Lương theo ngày công") as { basis?: string; amount: number };
    expect(luong.amount).toBe(15_000_000);
    expect(luong.basis).toContain("÷ 26 công × 26 công");
    const pcTax = rows.find((l) => l.kind === "row" && l.label === "Phụ cấp chịu thuế") as { amount: number };
    const pcFree = rows.find((l) => l.kind === "row" && l.label === "Phụ cấp không chịu thuế") as { amount: number };
    expect(pcTax.amount).toBe(1_000_000);
    expect(pcFree.amount).toBe(730_000);
    const ot = rows.find((l) => l.kind === "row" && l.label === "Tiền làm thêm giờ") as { basis?: string; amount: number };
    expect(ot.amount).toBe(1_081_731);
    expect(ot.basis).toContain("10 giờ");
    expect(ot.basis).toContain("hệ số 1,5");
    const totalA = rows.find((l) => l.kind === "total" && l.label === "Tổng thu nhập (A)") as { amount: number };
    expect(totalA.amount).toBe(17_811_731);
  });

  it("B khau tru tach tung khoan BH; thuc linh + bang chu; KHONG dong ky ten", () => {
    const bhxh = rows.find((l) => l.kind === "row" && l.label === "BHXH") as { basis?: string; amount: number };
    expect(bhxh.amount).toBe(800_000);
    expect(bhxh.basis).toContain("căn cứ 10.000.000đ × 8%");
    const net = rows.find((l) => l.kind === "total" && l.label === "THỰC LĨNH (A − B)") as { amount: number };
    expect(net.amount).toBe(16_761_731);
    const words = model.find((l) => l.kind === "note" && l.text.startsWith("Bằng chữ"));
    expect(words).toBeTruthy();
    if (words?.kind === "note") {
      expect(words.text).toContain("Mười sáu triệu bảy trăm sáu mươi mốt nghìn bảy trăm ba mươi mốt đồng");
    }
    expect(texts.join(" ")).not.toMatch(/ký tên|Ký nhận/i);
  });

  it("khung Cach tinh thue + khung Phan doanh nghiep dong tach rieng, day du so", () => {
    const taxFrame = rows.find((l) => l.kind === "row" && l.label === "Thu nhập chịu thuế") as { amount: number };
    expect(taxFrame.amount).toBe(16_721_154);
    const taxBase = rows.find((l) => l.kind === "row" && l.label === "Thu nhập tính thuế") as { amount: number };
    expect(taxBase.amount).toBe(0);
    const company = rows.find((l) => l.kind === "total" && l.label === "Tổng chi phí doanh nghiệp") as { amount: number };
    expect(company.amount).toBe(20_161_731);
    const union = rows.find((l) => l.kind === "row" && l.label === "Kinh phí công đoàn") as { basis?: string; amount: number };
    expect(union.amount).toBe(200_000);
    // Khung doanh nghiep dong: moi khoan kem % theo SPEC Muc 5
    const bhxhCo = rows.find((l) => l.kind === "row" && l.label === "BHXH (doanh nghiệp)") as { basis?: string; amount: number };
    expect(bhxhCo.amount).toBe(1_750_000);
    expect(bhxhCo.basis).toContain("× 17,5%");
    expect(union.basis).toContain("× 2%");
    // Hai khung duoc danh dau dong khung rieng
    const taxSection = model.find((l) => l.kind === "section" && l.text === "Cách tính thuế");
    const compSection = model.find((l) => l.kind === "section" && l.text === "Phần doanh nghiệp đóng");
    if (taxSection?.kind === "section") expect(taxSection.framed).toBe(true);
    if (compSection?.kind === "section") expect(compSection.framed).toBe(true);
  });

  it("doc so tien thanh chu: cac moc kiem chung", () => {
    expect(moneyToWords(0)).toBe("Không đồng");
    expect(moneyToWords(1081731)).toBe("Một triệu không trăm tám mươi mốt nghìn bảy trăm ba mươi mốt đồng");
    expect(moneyToWords(16761731)).toBe("Mười sáu triệu bảy trăm sáu mươi mốt nghìn bảy trăm ba mươi mốt đồng");
    expect(moneyToWords(11040000)).toBe("Mười một triệu không trăm bốn mươi nghìn đồng");
  });

  it("tập dòng chữ sinh ảnh PNG = tập dòng của mô hình phiếu chuẩn (QC-L4-02)", () => {
    const pngTexts = slipTextLines(detail, "2026-11");
    expect(pngTexts).toHaveLength(model.length);
    for (const line of model) {
      if (line.kind === "row") {
        const t = pngTexts.find((x) => x.startsWith(line.label));
        expect(t, `thiếu dòng ${line.label} trong ảnh`).toBeTruthy();
        if (line.basis) expect(t).toContain(line.basis);
        expect(t).toContain(line.amount.toLocaleString("vi-VN").replace(/,/g, "."));
      }
      if (line.kind === "total") {
        const t = pngTexts.find((x) => x.startsWith(line.label));
        expect(t).toBeTruthy();
      }
      if (line.kind === "text" || line.kind === "tiles" || line.kind === "section" || line.kind === "title" || line.kind === "footer" || line.kind === "note" || line.kind === "org") {
        expect(pngTexts).toContain(line.text);
      }
    }
  });
});
