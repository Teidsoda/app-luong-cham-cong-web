/* GÓI THEME MẪU 2 (QC sở hữu) — Dashboard đã chuyển sang class của gói theme,
   làm MẪU cho Thi công chuyển các màn còn lại. Nội dung, số liệu và liên kết
   giữ nguyên bản hiện tại; chỉ trình bày đổi. Thứ tự theo SPEC-KHUNG-TINH-MOI
   Mục 6 (Thay đổi số 3): thẻ KPI + biểu đồ xu hướng chi phí làm mặt chính,
   khối cảnh báo + hoạt động gần đây ở dưới. */
import Link from "next/link";
import { ensureDbReady, getDb } from "@/lib/db";
import { formatVnd } from "@/lib/labels";
import { getDashboard } from "@/server/services/dashboard";
import CostChart from "@/features/dashboard/chart";

export default async function Home() {
  await ensureDbReady();
  const db = await getDb();
  const d = await getDashboard(db);
  const [y, m] = d.month.split("-");
  const statusText = d.periodStatus === "closed"
    ? `Đã chốt (lần ${d.closeCount})`
    : d.periodStatus === "draft" ? "Đã có bảng công — chưa chốt" : "Chưa có bảng công";
  return (
    <section aria-label="Trang chính">
      <h1>Trang chính — tình hình kỳ lương {m}/{y}</h1>

      <div className="kpi-grid section" style={{ marginTop: 0 }}>
        <div className="card">
          <div className="kpi-label">Kỳ lương hiện tại</div>
          <p className="kpi-value">{m}/{y} — {statusText}</p>
          <p style={{ marginBottom: 0 }}>
            {d.periodStatus === "closed"
              ? <Link href={`/payslips?month=${d.month}`}>Xem bảng lương kỳ này</Link>
              : d.periodStatus === "draft"
                ? <Link href={`/payroll?month=${d.month}`}>Đi tới bước tính lương / chốt kỳ</Link>
                : <Link href={`/attendance?month=${d.month}`}>Đi tới nhập bảng công</Link>}
          </p>
        </div>
        <div className="card">
          <div className="kpi-label">Nhân sự hiện tại</div>
          <p className="kpi-value">{d.personnel.total} người đang làm</p>
          <p className="kpi-sub">
            Chính thức {d.personnel.byLabor.chinh_thuc ?? 0} · Văn phòng {d.personnel.byLabor.van_phong ?? 0} · Thời vụ {d.personnel.byLabor.thoi_vu ?? 0}
            {" "}— Lương tháng {d.personnel.byPay.luong_thang ?? 0} · Công nhật {d.personnel.byPay.cong_nhat ?? 0}
          </p>
          <p className="kpi-sub" style={{ marginBottom: 0 }}>
            Tháng này: {d.personnel.joined} người mới vào · {d.personnel.resigned} người nghỉ
          </p>
        </div>
        {d.latestClosed && (
          <div className="card">
            <div className="kpi-label">Tổng chi phí nhân sự kỳ chốt gần nhất ({d.latestClosed.month})</div>
            <p className="kpi-value">{formatVnd(d.latestClosed.totalCost)}</p>
            <p className="kpi-sub">
              = Tổng thu nhập {formatVnd(d.latestClosed.tongThuNhap)} + bảo hiểm công ty đóng {formatVnd(d.latestClosed.baoHiemCty)}
              {" "}· Thực lãnh {formatVnd(d.latestClosed.thucLanh)} · Thuế đã khấu trừ {formatVnd(d.latestClosed.thue)}
            </p>
            {d.delta && (
              <p style={{ marginBottom: 0 }}>
                So với kỳ trước: {d.delta.amount >= 0 ? "+" : "−"}{formatVnd(Math.abs(d.delta.amount))}
                {" "}({d.delta.pct >= 0 ? "+" : ""}{d.delta.pct.toFixed(1)}%)
              </p>
            )}
            <p style={{ marginBottom: 0 }}><Link href={`/payslips?month=${d.latestClosed.month}`}>Mở bảng lương kỳ này</Link></p>
          </div>
        )}
        {d.provisional && (
          <div className="card">
            <div className="kpi-label">Kỳ {d.month} — <em>tạm tính</em> (chưa chốt)</div>
            <p className="kpi-value">{formatVnd(d.provisional.totalCost)} <span style={{ fontSize: 13, fontWeight: 400, color: "var(--color-muted)" }}>tạm tính</span></p>
            <p className="kpi-sub" style={{ marginBottom: 0 }}>
              Tổng thu nhập {formatVnd(d.provisional.tongThuNhap)} + bảo hiểm công ty {formatVnd(d.provisional.baoHiemCty)} — số chính thức chỉ có sau khi chốt kỳ.
            </p>
          </div>
        )}
      </div>

      <div className="section">
        <h2>Tổng chi phí nhân sự — 12 tháng gần nhất (kỳ đã chốt)</h2>
        <CostChart points={d.chart.map((c) => ({ month: c.month, totalCost: c.totalCost }))} />
      </div>

      {d.warnings.length > 0 && (
        <div className="card card-warn section">
          <h2 style={{ marginTop: 0 }}>Việc cần làm / cảnh báo</h2>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {d.warnings.map((w) => (
              <li key={w.key} style={{ margin: "5px 0" }}>
                <Link href={w.href}>{w.text}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card section">
        <h2 style={{ marginTop: 0 }}>Hoạt động gần đây</h2>
        {d.recentActivity.length === 0 && <p style={{ color: "var(--color-muted)" }}>Chưa có hoạt động nào.</p>}
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {d.recentActivity.map((a) => (
            <li key={a.id} style={{ margin: "4px 0" }}>
              {a.at} — {a.actor} — {a.action}{a.label ? ` — ${a.label}` : ""}
            </li>
          ))}
        </ul>
        <p style={{ marginBottom: 0 }}><Link href="/audit">Xem toàn bộ nhật ký</Link></p>
      </div>
    </section>
  );
}
