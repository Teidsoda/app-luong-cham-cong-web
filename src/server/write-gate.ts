import { ApiError } from "@/lib/errors";
import type { Actor } from "@/lib/audit";

/**
 * Cong chi-xem THEO TAI KHOAN o TANG SERVICE (Thay doi kien truc so 2,
 * SPEC-WEB Muc 3 — thay cong theo vai tro may cua ban desktop): tai khoan
 * duoc danh dau chi xem thi bi tu choi MOI thao tac ghi o tang xu ly, ke ca
 * khi tai khoan co vai Quan tri va ke ca khi goi thang API (khong chi an nut).
 */
export function assertWritable(actor: Actor): void {
  if (actor.viewOnly) {
    throw new ApiError(403, "ACCOUNT_VIEW_ONLY",
      "Tài khoản này là tài khoản chỉ xem — chỉ xem, in và xuất file. Thao tác sửa dữ liệu phải dùng tài khoản được cấp quyền sửa.");
  }
}
