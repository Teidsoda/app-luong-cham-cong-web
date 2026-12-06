import { asc, eq } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { employees, payrollPeriods } from "@/lib/db/schema";
import { currentMonth } from "@/lib/labels";
import { getAttendanceMonth, computeLeaveAllocation } from "./attendance";
import { getMoneyAt } from "./employees";
import { computePayroll, getPeriod, type SlipData } from "./payroll";
import { getClosedSlips, recentAudit } from "./payslip";

/**
 * Dashboard (CHI-TIET-DASHBOARD da khoa): chi hien thi + dan duong, khong sua du lieu.
 * Canh bao suy ra tu du lieu that; so cua ky chua chot luon kem nhan "tam tinh".
 */

export interface DashWarning { key: string; text: string; href: string }
export interface MonthCost { month: string; tongThuNhap: number; baoHiemCty: number; totalCost: number; thucLanh: number; thue: number }

function monthCost(month: string, slips: SlipData[]): MonthCost {
  const tongThuNhap = slips.reduce((s, x) => s + x.lines.tongThuNhap, 0);
  // Chi phi cong ty phai tra them = BH cong ty + kinh phi cong doan (SPEC-KHUNG-TINH-MOI Muc 3.10).
  // Phieu dong bang o dinh dang khung cu (chi con trong du lieu thu) chua co congDoanCty — coi nhu 0.
  const baoHiemCty = slips.reduce((s, x) => s + x.lines.baoHiemCty + (x.lines.congDoanCty ?? 0), 0);
  return {
    month, tongThuNhap, baoHiemCty, totalCost: tongThuNhap + baoHiemCty,
    thucLanh: slips.reduce((s, x) => s + x.lines.thucLanh, 0),
    thue: slips.reduce((s, x) => s + x.lines.thueTncn, 0),
  };
}

function prevMonthOf(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function getDashboard(db: DB) {
  const month = currentMonth();
  const prevMonth = prevMonthOf(month);
  const period = await getPeriod(db, month);
  const closed = period?.status === "closed";
  const att = await getAttendanceMonth(db, month);
  const hasAttendance = att.rows.some((r) => Object.keys(r.entries).length > 0);
  const warnings: DashWarning[] = [];

  // --- Canh bao tu du lieu that ---
  if (!hasAttendance) {
    warnings.push({
      key: "no_attendance", href: `/attendance?month=${month}`,
      text: `Chưa có bảng công tháng ${month.slice(5)}/${month.slice(0, 4)} — hãy import hoặc nhập bảng công`,
    });
  } else {
    const unmarked = att.rows.reduce((s, r) => s + r.summary.unmarked, 0);
    if (unmarked > 0 && !closed) {
      warnings.push({
        key: "unmarked", href: `/attendance?month=${month}`,
        text: `Bảng công tháng này còn ${unmarked} ô ngày thường chưa chấm`,
      });
    }
    const latestImport = att.imports[0]; // imports xep MOI -> CU (desc createdAt): phan tu DAU la lan gan nhat
    if (latestImport) {
      const report = latestImport.report as { people?: { diffs?: string[] }[] } | null;
      const diffCount = (report?.people ?? []).reduce((s, p) => s + (p.diffs?.length ?? 0), 0);
      if (diffCount > 0) {
        warnings.push({
          key: "import_diffs", href: `/attendance?month=${month}`,
          text: `Lần import gần nhất của tháng này còn ${diffCount} chênh lệch chưa đối chiếu khớp`,
        });
      }
    }
  }
  // Thieu can cu bao hiem
  const activeNow = (await db.select().from(employees).orderBy(asc(employees.code)))
    .filter((e) => !e.deletedAt && e.status === "dang_lam");
  let missingBase = 0;
  for (const e of activeNow) {
    if (e.laborType === "thoi_vu") continue;
    const money = await getMoneyAt(db, e.id, month);
    if (money.insurance_base === null) missingBase += 1;
  }
  if (missingBase > 0) {
    warnings.push({
      key: "missing_insurance", href: "/employees",
      text: `Có ${missingBase} nhân viên chính thức/văn phòng chưa có căn cứ đóng bảo hiểm`,
    });
  }
  // Ky truoc chua chot
  const prevAtt = await getAttendanceMonth(db, prevMonth);
  const prevHasData = prevAtt.rows.some((r) => Object.keys(r.entries).length > 0);
  const prevPeriod = await getPeriod(db, prevMonth);
  if (prevHasData && prevPeriod?.status !== "closed") {
    warnings.push({
      key: "prev_unclosed", href: `/payroll?month=${prevMonth}`,
      text: `Kỳ lương ${prevMonth.slice(5)}/${prevMonth.slice(0, 4)} chưa chốt trong khi kỳ mới đã bắt đầu`,
    });
  }
  // No tam ung chuyen sang ky nay + het phep
  if (!closed) {
    try {
      const { slips } = await computePayroll(db, month).catch(() => ({ slips: [] as SlipData[] }));
      const debtors = slips.filter((s) => s.lines.tamUngNoDauKy > 0);
      if (debtors.length > 0) {
        warnings.push({
          key: "advance_debt", href: `/payroll?month=${month}`,
          text: `Có ${debtors.length} người còn nợ tạm ứng chuyển sang kỳ này (${debtors.map((d) => d.code).join(", ")})`,
        });
      }
    } catch { /* dau vao chua dat — canh bao o cong da nam o cac muc tren */ }
  }
  const year = Number(month.slice(0, 4));
  const exhausted: string[] = [];
  for (const e of activeNow) {
    const alloc = await computeLeaveAllocation(db, e, year);
    if (alloc.quota > 0 && (alloc.totalUnpaid > 0 || alloc.totalPaid >= alloc.quota)) exhausted.push(e.code);
  }
  if (exhausted.length > 0) {
    warnings.push({
      key: "leave_exhausted", href: `/attendance?month=${month}`,
      text: `Có ${exhausted.length} nhân viên đã dùng hết hoặc vượt hạn mức phép năm (${exhausted.join(", ")})`,
    });
  }

  // --- Con so chinh: ky da chot gan nhat + bieu do 12 thang ---
  const closedPeriods = (await db.select().from(payrollPeriods)
    .where(eq(payrollPeriods.status, "closed")).orderBy(asc(payrollPeriods.month)));
  const chart: MonthCost[] = [];
  for (const p of closedPeriods.slice(-12)) {
    chart.push(monthCost(p.month, await getClosedSlips(db, p.month)));
  }
  const latestClosed = chart.length > 0 ? chart[chart.length - 1] : null;
  const prevClosed = chart.length > 1 ? chart[chart.length - 2] : null;
  const delta = latestClosed && prevClosed
    ? { amount: latestClosed.totalCost - prevClosed.totalCost,
        pct: prevClosed.totalCost !== 0 ? ((latestClosed.totalCost - prevClosed.totalCost) / prevClosed.totalCost) * 100 : 0 }
    : null;

  // --- Tam tinh ky hien tai (neu chua chot va tinh duoc) ---
  let provisional: MonthCost | null = null;
  if (!closed) {
    try {
      const { slips } = await computePayroll(db, month);
      provisional = monthCost(month, slips);
    } catch { provisional = null; }
  }

  // --- Nhan su hien tai ---
  const byLabor: Record<string, number> = { chinh_thuc: 0, van_phong: 0, thoi_vu: 0 };
  const byPay: Record<string, number> = { luong_thang: 0, cong_nhat: 0 };
  for (const e of activeNow) {
    byLabor[e.laborType] = (byLabor[e.laborType] ?? 0) + 1;
    byPay[e.payType] = (byPay[e.payType] ?? 0) + 1;
  }
  const joined = activeNow.filter((e) => e.startDate.startsWith(month));
  const resignedThisMonth = (await db.select().from(employees))
    .filter((e) => !e.deletedAt && e.endDate && e.endDate.startsWith(month));

  const audit = await recentAudit(db, 8);
  return {
    month, periodStatus: closed ? "closed" : (hasAttendance ? "draft" : "no_data"),
    closeCount: period?.closeCount ?? 0,
    warnings, latestClosed, delta, provisional, chart,
    personnel: { total: activeNow.length, byLabor, byPay, joined: joined.length, resigned: resignedThisMonth.length },
    recentActivity: audit.map((a) => ({
      id: a.id, action: a.action, actor: a.actorUsername, label: a.entityLabel, at: a.createdAt,
    })),
  };
}

