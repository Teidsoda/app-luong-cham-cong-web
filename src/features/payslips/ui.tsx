"use client";
import { useCallback, useEffect, useState } from "react";
import { formatVnd } from "@/lib/labels";
import SlipDocument, { type SlipDetailData } from "./slip-document";
import { downloadSlipImage } from "./slip-image";

interface SlipRow {
  employeeId: string; code: string; fullName: string; payType: string;
  lines: {
    luongCong: number; tienTangCa: number; phuCapChiuThue: number; phuCapKhongThue: number; thuong: number; tongThuNhap: number;
    baoHiemNld: number; thueTncn: number; tamUngApDung: number; thucLanh: number; tamUngNoCuoiKy: number;
  };
}
interface TetItem { id: string; employeeId: string; code: string; fullName: string; amount: number; paid: number }
interface TetRound { id: string; year: number; payDate: string; total: number; items: TetItem[] }
interface YearRow { employeeId: string; code: string; fullName: string; tongThuNhap: number; baoHiemNld: number; baoHiemCty: number; thue: number; thucLanh: number; thuongTet: number }

const inp: React.CSSProperties = { padding: "5px 7px", borderRadius: 6, border: "1px solid var(--color-border)" };

export default function PayslipsClient({ viewOnly }: { viewOnly: boolean }) {
  const [months, setMonths] = useState<string[]>([]);
  const [month, setMonth] = useState("");
  const [slips, setSlips] = useState<SlipRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<SlipDetailData | null>(null);
  const [msg, setMsg] = useState("");
  const [rounds, setRounds] = useState<TetRound[]>([]);
  const [tetForm, setTetForm] = useState({ year: new Date().getFullYear() + 1, payDate: "" });
  const [tetDraft, setTetDraft] = useState<Record<string, { employeeId: string; amount: string }>>({});
  const [tetSlip, setTetSlip] = useState<{ item: TetItem; round: TetRound } | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [yearRows, setYearRows] = useState<YearRow[] | null>(null);

  const loadSlips = useCallback(async (m: string) => {
    if (!m) return;
    const r = await fetch(`/api/payslips?month=${m}`);
    if (r.ok) {
      const data = await r.json();
      setSlips(data.slips ?? []);
      setSelected(new Set());
    }
  }, []);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/payslips");
      if (r.ok) {
        const data = await r.json();
        setMonths(data.months ?? []);
        const wanted = new URLSearchParams(window.location.search).get("month");
        const m = wanted && (data.months ?? []).includes(wanted) ? wanted : (data.month ?? "");
        setMonth(m);
        if (m && m !== data.month) {
          const r2 = await fetch(`/api/payslips?month=${m}`);
          setSlips(r2.ok ? ((await r2.json()).slips ?? []) : []);
        } else {
          setSlips(data.slips ?? []);
        }
      }
      const t = await fetch("/api/tet");
      if (t.ok) setRounds((await t.json()).rounds ?? []);
    })();
  }, []);

  async function openDetail(employeeId: string) {
    const r = await fetch("/api/payslips/detail", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month, employeeId }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(data.message ?? "Không mở được phiếu"); return; }
    setDetail(data as SlipDetailData);
  }

  async function exportImages() {
    const ids = [...selected];
    if (ids.length === 0) { setMsg("Hãy tích chọn ít nhất 1 người để xuất ảnh."); return; }
    for (const id of ids) {
      const r = await fetch("/api/payslips/detail", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, employeeId: id }),
      });
      if (r.ok) downloadSlipImage((await r.json()) as SlipDetailData, month);
    }
    setMsg(`Đã xuất ảnh cho ${ids.length} phiếu.`);
  }

  async function tetPost(body: Record<string, unknown>) {
    const r = await fetch("/api/tet", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(data.message ?? "Có lỗi xảy ra"); return null; }
    const t = await fetch("/api/tet");
    if (t.ok) setRounds((await t.json()).rounds ?? []);
    return data;
  }

  async function loadYear() {
    const r = await fetch(`/api/payslips?year=${year}`);
    if (r.ok) setYearRows((await r.json()).yearSummary ?? []);
  }

  const printHref = `/payslips/print?month=${month}${selected.size > 0 ? `&ids=${[...selected].join(",")}` : ""}`;
  const totalNet = slips.reduce((s, x) => s + x.lines.thucLanh, 0);

  return (
    <div>
      <h1>Bảng lương</h1>
      <p style={{ color: "var(--color-muted)", maxWidth: 780 }}>
        Chỉ xem và xuất phiếu của các kỳ ĐÃ CHỐT ở tab Tính lương — số liệu ở đây là bản đóng băng,
        muốn sửa phải hủy chốt kỳ. Bấm vào tên nhân viên để mở phiếu lương của người đó.
        Mỗi lần mở một phiếu đều được ghi vào nhật ký hệ thống.
      </p>
      {msg && <p role="status">{msg}</p>}
      <label>Kỳ đã chốt:{" "}
        <select style={inp} value={month} onChange={(e) => { setMonth(e.target.value); void loadSlips(e.target.value); }}>
          {months.length === 0 && <option value="">(chưa có kỳ nào chốt)</option>}
          {months.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </label>
      {month && (
        <>
          <div style={{ display: "flex", gap: 8, margin: "12px 0", flexWrap: "wrap" }}>
            <a href={printHref} target="_blank" rel="noreferrer" className="btn-primary" style={{ textDecoration: "none", display: "inline-block", padding: "6px 12px", borderRadius: "var(--radius-sm)", border: "1px solid var(--color-primary)" }}>
              Xuất PDF {selected.size > 0 ? `(${selected.size} phiếu đã chọn)` : "(tất cả phiếu)"}
            </a>
            <button onClick={() => void exportImages()}>Xuất ảnh phiếu đã chọn (gửi Zalo)</button>
            <a href={`/api/payslips/excel?month=${month}`} className="btn-plain">Xuất Excel bảng lương kỳ</a>
          </div>
          <table style={{ borderCollapse: "collapse", width: "100%" }}>
            <thead><tr>
              <th></th><th style={{ textAlign: "left" }}>Nhân viên</th>
              <th style={{ textAlign: "right" }}>Lương công</th><th style={{ textAlign: "right" }}>Phụ cấp</th>
              <th style={{ textAlign: "right" }}>Tăng ca</th><th style={{ textAlign: "right" }}>Tổng thu nhập</th>
              <th style={{ textAlign: "right" }}>Bảo hiểm</th><th style={{ textAlign: "right" }}>Thuế</th>
              <th style={{ textAlign: "right" }}>Tạm ứng</th><th style={{ textAlign: "right" }}>Thực lãnh</th><th></th>
            </tr></thead>
            <tbody>
              {slips.map((s) => (
                <tr key={s.employeeId} style={{ borderTop: "1px solid var(--color-border)" }}>
                  <td><input type="checkbox" checked={selected.has(s.employeeId)}
                    onChange={(e) => {
                      const next = new Set(selected);
                      if (e.target.checked) next.add(s.employeeId); else next.delete(s.employeeId);
                      setSelected(next);
                    }} /></td>
                  <td>
                    <button className="btn-plain" style={{ font: "inherit", textAlign: "left" }}
                      onClick={() => void openDetail(s.employeeId)} title="Mở phiếu lương">
                      {s.code} · {s.fullName}
                    </button>
                  </td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.luongCong)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.phuCapChiuThue + s.lines.phuCapKhongThue)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.tienTangCa)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.tongThuNhap)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.baoHiemNld)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.thueTncn)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(s.lines.tamUngApDung)}</td>
                  <td className="num" style={{ textAlign: "right" }}><strong>{formatVnd(s.lines.thucLanh)}</strong></td>
                  <td><button onClick={() => void openDetail(s.employeeId)}>Xem phiếu</button></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr style={{ borderTop: "2px solid var(--color-border)" }}>
              <td colSpan={9} style={{ textAlign: "right" }}><strong>Tổng thực lãnh kỳ</strong></td>
              <td className="num" style={{ textAlign: "right" }}><strong>{formatVnd(totalNet)}</strong></td><td></td>
            </tr></tfoot>
          </table>
        </>
      )}

      <section style={{ marginTop: 28, border: "1px solid var(--color-border)", borderRadius: 8, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Đợt thưởng Tết (phiếu riêng, nhập tay hoàn toàn)</h2>
        {!viewOnly && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span>Năm: <input style={{ ...inp, width: 90 }} type="number" value={tetForm.year}
              onChange={(e) => setTetForm({ ...tetForm, year: Number(e.target.value) })} /></span>
            <span>Ngày trả: <input style={inp} type="date" value={tetForm.payDate}
              onChange={(e) => setTetForm({ ...tetForm, payDate: e.target.value })} /></span>
            <button onClick={() => void tetPost({ action: "create_round", year: tetForm.year, payDate: tetForm.payDate })}>
              Tạo đợt thưởng Tết
            </button>
            <span style={{ color: "var(--color-muted)" }}>Thuế của thưởng được cộng vào thu nhập của tháng trả (ở tab Tính lương).</span>
          </div>
        )}
        {rounds.map((r) => (
          <div key={r.id} style={{ marginTop: 14 }}>
            <h3 style={{ margin: "6px 0" }}>Thưởng Tết {r.year} — trả ngày {r.payDate} — tổng {formatVnd(r.total)}</h3>
            <table style={{ borderCollapse: "collapse", minWidth: 560 }}>
              <thead><tr><th style={{ textAlign: "left" }}>Nhân viên</th><th style={{ textAlign: "right" }}>Số tiền (nhập tay)</th><th>Đã trả</th><th></th></tr></thead>
              <tbody>
                {r.items.map((i) => (
                  <tr key={i.id} style={{ borderTop: "1px solid var(--color-border)" }}>
                    <td>{i.code} · {i.fullName}</td>
                    <td className="num" style={{ textAlign: "right" }}>{formatVnd(i.amount)}</td>
                    <td style={{ textAlign: "center" }}>
                      <input type="checkbox" disabled={viewOnly} checked={i.paid === 1}
                        onChange={(e) => void tetPost({ action: "set_paid", itemId: i.id, paid: e.target.checked })} />
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button onClick={async () => {
                        const data = await tetPost({ action: "view", itemId: i.id });
                        if (data) setTetSlip({ item: i, round: r });
                      }}>Xem phiếu Tết</button>{" "}
                      {!viewOnly && <button onClick={() => void tetPost({ action: "delete_item", itemId: i.id })}>Xóa</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!viewOnly && (
              <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
                <select style={inp} value={tetDraft[r.id]?.employeeId ?? ""}
                  onChange={(e) => setTetDraft({ ...tetDraft, [r.id]: { employeeId: e.target.value, amount: tetDraft[r.id]?.amount ?? "" } })}>
                  <option value="">— Chọn nhân viên —</option>
                  {slips.map((s) => <option key={s.employeeId} value={s.employeeId}>{s.code} · {s.fullName}</option>)}
                </select>
                <input style={{ ...inp, textAlign: "right" }} inputMode="numeric" placeholder="Số tiền thưởng"
                  value={tetDraft[r.id]?.amount ?? ""}
                  onChange={(e) => setTetDraft({ ...tetDraft, [r.id]: { employeeId: tetDraft[r.id]?.employeeId ?? "", amount: e.target.value } })} />
                <button onClick={() => void tetPost({
                  action: "set_item", roundId: r.id,
                  employeeId: tetDraft[r.id]?.employeeId, amount: Number(tetDraft[r.id]?.amount ?? 0),
                })}>Ghi thưởng</button>
              </div>
            )}
          </div>
        ))}
      </section>

      <section style={{ marginTop: 28, border: "1px solid var(--color-border)", borderRadius: 8, padding: 12 }}>
        <h2 style={{ marginTop: 0 }}>Tổng hợp năm (phục vụ quyết toán)</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span>Năm: <input style={{ ...inp, width: 90 }} type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} /></span>
          <button onClick={() => void loadYear()}>Xem tổng hợp</button>
          <a href={`/api/payslips/excel-year?year=${year}`} className="btn-plain">Xuất Excel tổng hợp năm</a>
        </div>
        {yearRows && (
          <table style={{ borderCollapse: "collapse", marginTop: 10, width: "100%" }}>
            <thead><tr>
              <th style={{ textAlign: "left" }}>Nhân viên</th><th style={{ textAlign: "right" }}>Tổng thu nhập</th>
              <th style={{ textAlign: "right" }}>Bảo hiểm NLĐ</th><th style={{ textAlign: "right" }}>Bảo hiểm công ty</th>
              <th style={{ textAlign: "right" }}>Thuế đã khấu trừ</th><th style={{ textAlign: "right" }}>Tổng thực lãnh</th>
              <th style={{ textAlign: "right" }}>Thưởng Tết</th>
            </tr></thead>
            <tbody>
              {yearRows.map((r) => (
                <tr key={r.employeeId} style={{ borderTop: "1px solid var(--color-border)" }}>
                  <td>{r.code} · {r.fullName}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(r.tongThuNhap)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(r.baoHiemNld)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(r.baoHiemCty)}</td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(r.thue)}</td>
                  <td className="num" style={{ textAlign: "right" }}><strong>{formatVnd(r.thucLanh)}</strong></td>
                  <td className="num" style={{ textAlign: "right" }}>{formatVnd(r.thuongTet)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {detail && (
        <div className="modal-backdrop" style={{ alignItems: "center" }}
          onClick={() => setDetail(null)}>
          <div className="modal-card modal-mid"
            onClick={(e) => e.stopPropagation()}>
            <SlipDocument detail={detail} month={month} />
            <p style={{ textAlign: "right", padding: "0 16px 12px" }}>
              <button onClick={() => downloadSlipImage(detail, month)}>Xuất ảnh phiếu này</button>{" "}
              <button onClick={() => setDetail(null)}>Đóng</button>
            </p>
          </div>
        </div>
      )}

      {tetSlip && (
        <div className="modal-backdrop" style={{ alignItems: "center" }}
          onClick={() => setTetSlip(null)}>
          <div className="modal-card" style={{ maxWidth: 520 }}
            onClick={(e) => e.stopPropagation()}>
            <h2 style={{ textAlign: "center", margin: "4px 0" }}>PHIẾU THƯỞNG TẾT {tetSlip.round.year}</h2>
            <p>Họ tên: <strong>{tetSlip.item.fullName}</strong> · Mã NV: {tetSlip.item.code}</p>
            <p>Ngày trả: {tetSlip.round.payDate} · Trạng thái: {tetSlip.item.paid === 1 ? "Đã trả" : "Chưa trả"}</p>
            <p style={{ fontSize: 18 }}>Số tiền thưởng: <strong className="num">{formatVnd(tetSlip.item.amount)}</strong></p>
            <p style={{ color: "var(--color-muted)", fontSize: 13 }}>
              Thuế thu nhập cá nhân của khoản thưởng này được tính gộp vào thu nhập của tháng trả ở phiếu lương tháng tương ứng.
            </p>
            <p style={{ textAlign: "center", color: "var(--color-muted)", fontSize: 12.5 }}>Bản quyền thuộc DNME</p>
            <p style={{ textAlign: "right" }}><button onClick={() => setTetSlip(null)}>Đóng</button></p>
          </div>
        </div>
      )}
    </div>
  );
}
