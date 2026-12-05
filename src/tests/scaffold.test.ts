import { describe, expect, it } from "vitest";
import { formatEmployeeCode } from "@/lib/employee-code";

// Test mẫu của Cổng khởi tạo H-07: chỉ kiểm luật định dạng mã đã khóa ở SPEC,
// chưa phải tính năng Nhân viên (thi công sau khi AGENTS.md được duyệt).
describe("scaffold — định dạng mã nhân viên", () => {
  it("NV + tối thiểu 2 chữ số, tăng dần", () => {
    expect(formatEmployeeCode(1)).toBe("NV01");
    expect(formatEmployeeCode(9)).toBe("NV09");
    expect(formatEmployeeCode(10)).toBe("NV10");
    expect(formatEmployeeCode(123)).toBe("NV123");
  });
  it("từ chối số không hợp lệ", () => {
    expect(() => formatEmployeeCode(0)).toThrow();
    expect(() => formatEmployeeCode(1.5)).toThrow();
  });
});
