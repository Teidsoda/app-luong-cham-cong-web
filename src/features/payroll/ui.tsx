"use client";
import { useCallback, useEffect, useState } from "react";
import { formatVnd, currentMonth } from "@/lib/labels";

interface SlipLines {
  congChinh: number; tienPhep: number; tienLeKhongDiLam: number;
  congThemChuNhat: number; congThemLe: number; luongChinh: number;
  tangCa: number; choViec: number; trucDem: number;
  allowances: { code: string; name: string; monthlyAmount: number; amount: number }[];
  phuCapTong: number; thuong: number; tongThuNhap: number;
  bhxhNld: number; bhytNld: number; bhtnNld: number; baoHiemNld: number;
  bhxhCty: number; bhytCty: number; bhtnCty: number; baoHiemCty: number;
  thueTncn: number; tamUngNoDauKy: number; tamUngKyNay: number; tamUngApDung: number;
  khauTruKhac: number; thucLanh: number; tamUngNoCuoiKy: number;
}
interface Slip {
  employeeId: string; code: string; fullName: string; payType: string; laborType: string;
  inputs: {
    W: number; S: number; H: number; P: number; U: number;
    monthlySalary: number | null; dailyRate: number | null; insuranceBase: number | null;
    dependentsCount: number; otNormal: number; otSunday: number; otHoliday: number;
    waitingDays: number; nightHours: number;
  };
  lines: SlipLines;
}
interface Entry { id: string; employeeId: string; kind: string; entryDate: string; amount: number; note: string | null }
interface State {
  period: { status: string; closeCount: number; closedAt: string | null } | null;
  checks: { errors: string[] };
  slips: Slip[]; fromClosed: boolean; entries: Entry[];
}

const inp: React.CSSProperties = { padding: "5px 7px", borderRadius: 6, border: "1px solid var(--color-border)" };
const KIND_LABEL: Record<string, string> = { tam_ung: "Tạm ứng", thuong: "Thưởng", khau_tru_khac: "Khấu trừ khác" };

export default function PayrollClient({ isAdmin, viewOnly }: { isAdmin: boolean; viewOnly: boolean }) {
  const [month, setMonth] = useState(currentMonth());
  const [state, setState] = useState<State | null>(null);
  const [msg, setMsg] = useState("");
  const [detail, setDetail] = useState<Slip | null>(null);
  const [uncloseReason, setUncloseReason] = useState("");
  const [form, setForm] = useState({ employeeId: "", kind: "tam_ung", entryDate: "", amount: "", note: "" });

  const load = useCallback(async () => {
    const r = await fetch(`/api/payroll?month=${month}`);
    if (r.ok) setState(await r.json());
  }, [month]);
  useEffect(() => { void load(); }, [load]);

  async function call(url: string, method: string, body?: unknown) {
    const r = await fetch(url, {
      method, headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      setMsg(data.warnings?.length ? `${data.message}: ${data.warnings.join(" · ")}` : (data.message ?? "Có lỗi xảy ra"));
      return false;
    }
    setMsg("Đã lưu.");
    await load();
    return true;
  }

  const closed = state?.period?.status === "closed";
  const errors = state?.checks.errors ?? [];
  const totalNet = (state?.slips ?? []).reduce((s, x) => s + x.lines.thucLanh, 0);

  return (
    <div>
      <h1>Tính lương</h1>
      <label>Kỳ lương (tháng):{" "}
        <input type="month" value={month} onChange={(e) => { setMonth(e.target.value); setDetail(null); }} />
      </label>{" "}
      <span>
        Trạng thái kỳ:{" "}
        {closed
          ? <span className="pill pill-success">ĐÃ CHỐT (lần chốt {state?.period?.closeCount})</span>
          : <span className="pill pill-warning">Đang tính thử (chưa chốt)</span>}
      </span>
      {msg && <p role="status">{msg}</p>}

      <section style={{ marginTop: 14, border: "1px solid var(--color-border)", borderRadius: 8, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>1 · Kiểm tra đầu vào</h2>
        {errors.length === 0
          ? <p style={{ color: "var(--color-primary)" }}>Đạt — đủ điều kiện tính lương kỳ này.</p>
          : <ul style={{ color: "var(--color-danger)", margin: 0 }}>
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>}
      </section>

      {!closed && !viewOnly && (
        <section style={{ marginTop: 14, border: "1px solid var(--color-border)", borderRadius: 8, padding: 12 }}>
          <h2 style={{ marginTop: 0 }}>2 · Khoản nhập tay trong kỳ (tạm ứng · thưởng · khấu trừ khác)</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select style={inp} value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
              <option value="">— Chọn nhân viên —</option>
              {(state?.slips ?? []).map((s) => <option key={s.employeeId} value={s.employeeId}>{s.code} · {s.fullName}</option>)}
            </select>
            <select style={inp} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input style={inp} type="date" value={form.entryDate} onChange={(e) => setForm({ ...form, entryDate: e.target.value })} />
            <input style={{ ...inp, textAlign: "right" }} inputMode="numeric" placeholder="Số tiền (đồng)"
              value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            <input style={{ ...inp, minWidth: 220 }} placeholder="Ghi chú / lý do (bắt buộc với khấu trừ khác)"
              value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <button onClick={() => call("/api/payroll/entry", "POST", {
              month, employeeId: form.employeeId, kind: form.kind,
              entryDate: form.entryDate, amount: Number(form.amount), note: form.note || null,
            })}>Thêm khoản</button>
          </div>
          {(state?.entries ?? []).length > 0 && (
            <table style={{ borderCollapse: "collapse", marginTop: 10 }}>
              <thead><tr><th style={{ textAlign: "left" }}>Ngày</th><th style={{ textAlign: "left" }}>Loại</th><th style={{ textAlign: "right" }}>Số tiền</th><th style={{ textAlign: "left" }}>Ghi chú</th><th></th></tr></thead>
              <tbody>
                {state!.entries.map((en) => (
                  <tr key={en.id} style={{ borderTop: "1px solid var(--color-border)" }}>
                    <td>{en.entryDate}</td><td>{KIND_LABEL[en.kind]}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(en.amount)}</td>
                    <td>{en.note ?? ""}</td>
                    <td><button onClick={() => call("/api/payroll/entry", "DELETE", { entryId: en.id })}>Xóa</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      <section style={{ marginTop: 14 }}>
        <h2>3 · Kết quả {state?.fromClosed ? "(phiếu đã chốt — đóng băng)" : "tính thử"}</h2>
        {errors.length > 0 && !closed
          ? <p style={{ color: "var(--color-muted)" }}>Chưa tính được — hãy xử lý hết lỗi ở bước 1.</p>
          : (
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>
                <th style={{ textAlign: "left" }}>Nhân viên</th><th style={{ textAlign: "left" }}>Hình thức</th>
                <th style={{ textAlign: "right" }}>Lương chính</th><th style={{ textAlign: "right" }}>Tăng ca</th>
                <th style={{ textAlign: "right" }}>Phụ cấp</th><th style={{ textAlign: "right" }}>Thưởng</th>
                <th style={{ textAlign: "right" }}>Bảo hiểm</th><th style={{ textAlign: "right" }}>Thuế</th>
                <th style={{ textAlign: "right" }}>Tạm ứng</th><th style={{ textAlign: "right" }}>Thực lãnh</th>
                <th style={{ textAlign: "right" }}>Nợ ứng cuối kỳ</th><th></th>
              </tr></thead>
              <tbody>
                {(state?.slips ?? []).map((s) => (
                  <tr key={s.employeeId} style={{ borderTop: "1px solid var(--color-border)" }}>
                    <td>{s.code} · {s.fullName}</td>
                    <td>{s.payType === "cong_nhat" ? "Công nhật" : "Lương tháng"}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.luongChinh)}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.tangCa)}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.phuCapTong)}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.thuong)}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.baoHiemNld)}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.thueTncn)}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.tamUngApDung)}</td>
                    <td className="num" style={{ textAlign: "right" }}><strong>{formatVnd(s.lines.thucLanh)}</strong></td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.tamUngNoCuoiKy)}</td>
                    <td><button onClick={() => setDetail(s)}>Chi tiết phiếu</button></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr style={{ borderTop: "2px solid var(--color-border)" }}>
                <td colSpan={9} style={{ textAlign: "right" }}><strong>Tổng thực lãnh</strong></td>
                <td className="num" style={{ textAlign: "right" }}><strong>{formatVnd(totalNet)}</strong></td>
                <td colSpan={2}></td>
              </tr></tfoot>
            </table>
          )}
      </section>

      {isAdmin && !viewOnly && (
        <section style={{ marginTop: 16, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {!closed
            ? <button className="btn-primary" disabled={errors.length > 0}
              onClick={() => { if (window.confirm(`Chốt kỳ lương ${month}? Phiếu sẽ đóng băng và bảng công tháng này bị khóa.`)) void call("/api/payroll/close", "POST", { month }); }}>
              Chốt kỳ lương {month}
            </button>
            : <>
              <input style={{ ...inp, minWidth: 280 }} placeholder="Lý do hủy chốt (bắt buộc)"
                value={uncloseReason} onChange={(e) => setUncloseReason(e.target.value)} />
              <button className="btn-accent" onClick={() => call("/api/payroll/unclose", "POST", { month, reason: uncloseReason })}>
                Hủy chốt kỳ
              </button>
            </>}
        </section>
      )}

      {detail && (
        <div className="modal-backdrop" style={{ alignItems: "center" }}
          onClick={() => setDetail(null)}>
          <div className="modal-card" style={{ maxHeight: "88vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginTop: 0 }}>Phiếu tính lương — {detail.code} · {detail.fullName}</h2>
            <p style={{ color: "var(--color-muted)" }}>
              Kỳ {month} · {detail.payType === "cong_nhat" ? `Công nhật — đơn giá ngày ${formatVnd(detail.inputs.dailyRate)}` : `Lương tháng ${formatVnd(detail.inputs.monthlySalary)}`}
              {" "}· Công: thường {detail.inputs.W} · chủ nhật {detail.inputs.S} · lễ {detail.inputs.H} · phép {detail.inputs.P} · không lương {detail.inputs.U}
              {" "}· Tăng ca: {detail.inputs.otNormal}h thường / {detail.inputs.otSunday}h CN / {detail.inputs.otHoliday}h lễ
              {" "}· Chờ việc {detail.inputs.waitingDays} ngày · Trực đêm {detail.inputs.nightHours} giờ · Người phụ thuộc: {detail.inputs.dependentsCount}
            </p>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <tbody>
                <Row label="Lương chính" value={detail.lines.congChinh} />
                {detail.lines.tienPhep > 0 && <Row label="Tiền ngày phép (có lương)" value={detail.lines.tienPhep} />}
                {detail.lines.tienLeKhongDiLam > 0 && <Row label="Tiền ngày lễ không đi làm" value={detail.lines.tienLeKhongDiLam} />}
                {detail.lines.congThemChuNhat > 0 && <Row label="Cộng thêm làm chủ nhật" value={detail.lines.congThemChuNhat} />}
                {detail.lines.congThemLe > 0 && <Row label="Cộng thêm làm ngày lễ" value={detail.lines.congThemLe} />}
                <Row label="Tăng ca" value={detail.lines.tangCa} />
                <Row label="Chờ việc (50%)" value={detail.lines.choViec} />
                <Row label="Trực đêm" value={detail.lines.trucDem} />
                {detail.lines.allowances.map((a) => (
                  <Row key={a.code} label={`Phụ cấp ${a.name} (tháng ${formatVnd(a.monthlyAmount)})`} value={a.amount} />
                ))}
                <Row label="Thưởng trong kỳ" value={detail.lines.thuong} />
                <Row label="TỔNG THU NHẬP" value={detail.lines.tongThuNhap} bold />
                <Row label="Bảo hiểm người lao động (BHXH/BHYT/BHTN)" value={-detail.lines.baoHiemNld} />
                <Row label="Thuế thu nhập cá nhân" value={-detail.lines.thueTncn} />
                <Row label={`Tạm ứng trừ kỳ này (đầu kỳ nợ ${formatVnd(detail.lines.tamUngNoDauKy)} + kỳ này ${formatVnd(detail.lines.tamUngKyNay)})`} value={-detail.lines.tamUngApDung} />
                {detail.lines.khauTruKhac > 0 && <Row label="Khấu trừ khác" value={-detail.lines.khauTruKhac} />}
                <Row label="THỰC LÃNH" value={detail.lines.thucLanh} bold />
                {detail.lines.tamUngNoCuoiKy > 0 && <Row label="Tạm ứng còn nợ — chuyển trừ kỳ sau" value={detail.lines.tamUngNoCuoiKy} />}
                <Row label="Bảo hiểm công ty đóng (không trừ lương — để biết chi phí)" value={detail.lines.baoHiemCty} muted />
              </tbody>
            </table>
            <p style={{ textAlign: "right" }}><button onClick={() => setDetail(null)}>Đóng</button></p>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold, muted }: { label: string; value: number; bold?: boolean; muted?: boolean }) {
  return (
    <tr style={{ borderTop: "1px solid var(--color-border)", color: muted ? "var(--color-muted)" : undefined }}>
      <td style={{ padding: "4px 0" }}>{bold ? <strong>{label}</strong> : label}</td>
      <td className="num" style={{ textAlign: "right" }}>{bold ? <strong>{formatVnd(value)}</strong> : formatVnd(value)}</td>
    </tr>
  );
}
