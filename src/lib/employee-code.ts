/** Định dạng mã nhân viên đã khóa: NV01, NV02… (không tái sử dụng — luật ở tầng dữ liệu, Lát 1 bước c). */
export function formatEmployeeCode(seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) {
    throw new Error("ERROR / seq phải là số nguyên >= 1 / FIX: cấp seq từ bộ đếm không tái sử dụng");
  }
  return `NV${String(seq).padStart(2, "0")}`;
}
