"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/components/custom/api";
import { useToast } from "@/components/custom/toast";

type Entry = { workValue: number | null; otHours: number; waitingDays: number; nightHours: number };
type Summary = {
  totalWork: number; sundayWork: number; holidayWork: number; zeroDays: number;
  paidLeaveDays: number; unpaidDays: number; holidaysInMonth: number;
  otNormal: number; otSunday: number; otHoliday: number;
  waitingDays: number; nightHours: number; unmarked: number;
};
type Row = {
  employee: { id: string; code: string; fullName: string; startDate: string; endDate: string | null };
  entries: Record<string, Entry>;
  summary: Summary;
};
type MonthData = {
  month: string; locked: boolean;
  days: { day: string; kind: "le" | "chu_nhat" | "thuong" }[];
  rows: Row[];
  imports: { id: string; fileName: string; importedBy: string; createdAt: string }[];
};
type PreviewRow = {
  name: string; employeeId: string | null; employeeLabel: string | null;
  days: { day: string; work: number | null; ot: number }[];
  computed: { nc: number; tc: number; cn: number; le: number; phep: number };
  file: { nc: number | null; tc: number | null; cn: number | null; le: number | null; phep: number | null };
  diffs: string[]; weird: { day: string; raw: string }[];
  skippedDays: string[];
};
type Preview = { monthMatch: boolean; fileMonth: string; rows: PreviewRow[]; unmatchedNames: string[] };

type Mode = "work" | "ot" | "extra";
const num = (n: number) => (Number.isInteger(n) ? String(n) : String(n).replace(".", ","));

export default function AttendanceClient({ isAdmin, viewOnly }: { isAdmin: boolean; viewOnly: boolean }) {
  const toast = useToast();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [data, setData] = useState<MonthData | null>(null);
  const [mode, setMode] = useState<Mode>("work");
  const [error, setError] = useState<string | null>(null);
  const [sel, setSel] = useState<{ empId: string; day: string } | null>(null);
  const [editNum, setEditNum] = useState("");
  const [editNight, setEditNight] = useState("");
  const [copyFrom, setCopyFrom] = useState("");
  const [copyTo, setCopyTo] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const d = await api<MonthData>(`/api/attendance?month=${month}`);
      setData(d);
      setSel(null);
    } catch (e) { setError((e as Error).message); }
  }, [month]);
  useEffect(() => { void load(); }, [load]);

  const locked = data?.locked ?? false;
  const readOnly = locked || viewOnly;

  const post = async (url: string, body: unknown, okMsg: string) => {
    setError(null);
    try {
      await api(url, { method: "POST", body: JSON.stringify(body) });
      toast(okMsg);
      await load();
    } catch (e) { setError((e as Error).message); }
  };

  const selRow = data?.rows.find((r) => r.employee.id === sel?.empId);
  const selEntry: Entry | undefined = sel ? selRow?.entries[sel.day] : undefined;
  const selKind = data?.days.find((d) => d.day === sel?.day)?.kind;

  const saveCell = async (field: "work" | "ot" | "waiting" | "night", value: number | null) => {
    if (!sel) return;
    await post("/api/attendance/cell", { employeeId: sel.empId, day: sel.day, field, value },
      `Đã lưu ô ${sel.day.slice(8)}/${sel.day.slice(5, 7)} cho ${selRow?.employee.fullName ?? ""}`);
  };
  const saveExtra = async () => {
    if (!sel) return;
    const w = editNum === "" ? 0 : Number(editNum.replace(",", "."));
    const n = editNight === "" ? 0 : Number(editNight.replace(",", "."));
    setError(null);
    try {
      await api("/api/attendance/cell", { method: "POST", body: JSON.stringify({ employeeId: sel.empId, day: sel.day, field: "waiting", value: w }) });
      await api("/api/attendance/cell", { method: "POST", body: JSON.stringify({ employeeId: sel.empId, day: sel.day, field: "night", value: n }) });
      toast("Đã lưu chờ việc / trực đêm");
      await load();
    } catch (e) { setError((e as Error).message); }
  };

  const onPickCell = (empId: string, day: string, entry: Entry | undefined) => {
    setSel({ empId, day });
    setEditNum(entry && entry.waitingDays ? String(entry.waitingDays) : "");
    setEditNight(entry && entry.nightHours ? String(entry.nightHours) : "");
  };

  const onFile = async (f: File) => {
    setError(null); setFileName(f.name);
    const fd = new FormData();
    fd.append("file", f);
    try {
      const res = await fetch(`/api/attendance/import/preview?month=${month}`, { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message ?? "Không đọc được file");
      setPreview(json.preview as Preview);
      setAssign({});
    } catch (e) { setError((e as Error).message); }
    if (fileRef.current) fileRef.current.value = "";
  };

  const confirmImport = async () => {
    if (!preview) return;
    const people = preview.rows
      .map((r) => ({ r, empId: r.employeeId ?? assign[r.name] ?? null }))
      .filter((x) => x.empId)
      .map((x) => ({ employeeId: x.empId!, days: x.r.days }));
    if (!people.length) { setError("Chưa có người nào được ghép hồ sơ để import"); return; }
    if (!window.confirm(`Import sẽ THAY THẾ dữ liệu ngày công + giờ tăng ca chưa khóa của tháng ${month} (${people.length} người). Chờ việc / trực đêm nhập tay được giữ nguyên. Tiếp tục?`)) return;
    const report = {
      people: preview.rows.map((r) => ({
        employeeId: r.employeeId ?? assign[r.name] ?? null, name: r.name,
        computedNc: r.computed.nc, fileNc: r.file.nc, computedTc: r.computed.tc, fileTc: r.file.tc,
        computedCn: r.computed.cn, fileCn: r.file.cn, diffs: r.diffs, weird: r.weird,
      })),
    };
    setError(null);
    try {
      await api("/api/attendance/import/confirm", { method: "POST", body: JSON.stringify({ month, fileName, people, report }) });
      toast(`Đã import bảng công tháng ${month} từ file ${fileName}`);
      setPreview(null);
      await load();
    } catch (e) { setError((e as Error).message); }
  };

  const cellText = (e: Entry | undefined): string => {
    if (mode === "work") return e?.workValue === null || e?.workValue === undefined ? "" : num(e.workValue);
    if (mode === "ot") return e?.otHours ? num(e.otHours) : "";
    const parts: string[] = [];
    if (e?.waitingDays) parts.push(`CV ${num(e.waitingDays)}`);
    if (e?.nightHours) parts.push(`Đ ${num(e.nightHours)}`);
    return parts.join(" · ");
  };

  return (
    <main>
      <h1>Chấm công</h1>
      <p style={{ color: "var(--color-muted)", marginTop: 0 }}>
        Bảng công theo tháng: ô ngày công ghi 1 · 0,5 · 0 (0 = không đi làm, tính vào phép năm theo thứ tự thời gian;
        ngày 0 rơi vào ngày lễ hoặc ngày nghỉ tuần không tính vào phép);
        giờ tăng ca tính theo một hệ số chung ở màn Cài đặt.
        Chờ việc ghi theo ngày, trực đêm ghi theo giờ — nhập tay trong app.
      </p>

      <div className="toolbar">
        <label>Tháng <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ marginLeft: 4 }} /></label>
        <span role="tablist" aria-label="Chế độ xem" style={{ display: "flex", gap: 4 }}>
          <button className={mode === "work" ? "btn btn-primary" : "btn"} onClick={() => setMode("work")}>Ngày công</button>
          <button className={mode === "ot" ? "btn btn-primary" : "btn"} onClick={() => setMode("ot")}>Giờ tăng ca</button>
          <button className={mode === "extra" ? "btn btn-primary" : "btn"} onClick={() => setMode("extra")}>Chờ việc · Trực đêm</button>
        </span>
        {!readOnly && (
          <>
            <button onClick={() => { if (window.confirm(`Điền công cho các ngày còn trống của tháng ${month} (cả danh sách)? Chỉ điền vào ô ngày thường đang trống, chừa ngày nghỉ tuần, ngày lễ và ngày chưa tới, không đè ô đã có giá trị.`)) void post("/api/attendance/fill", { month }, "Đã điền công ngày còn trống"); }}>Điền công ngày còn trống</button>
            <button onClick={() => { if (window.confirm(`Xóa công cả tháng ${month}? Toàn bộ ô ngày công và giờ tăng ca của tháng sẽ bị xóa (chờ việc / trực đêm được giữ nguyên).`)) void post("/api/attendance/clear", { month }, "Đã xóa công cả tháng"); }}>Xóa công cả tháng</button>
            <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input type="date" value={copyFrom} min={`${month}-01`} max={`${month}-31`} onChange={(e) => setCopyFrom(e.target.value)} aria-label="Ngày nguồn" />
              →
              <input type="date" value={copyTo} min={`${month}-01`} max={`${month}-31`} onChange={(e) => setCopyTo(e.target.value)} aria-label="Ngày đích" />
              <button disabled={!copyFrom || !copyTo} onClick={() => void post("/api/attendance/copy-day", { month, fromDay: copyFrom, toDay: copyTo }, "Đã chép công")}>Chép công</button>
            </span>
            <button onClick={() => void post("/api/attendance/undo", { month }, "Đã hoàn tác lần sửa gần nhất")}>Hoàn tác</button>
            <label className="btn-plain">
              Import Excel (BCC)
              <input ref={fileRef} type="file" accept=".xlsx" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); }} />
            </label>
          </>
        )}
        {isAdmin && !viewOnly && (
          <button onClick={() => void post("/api/attendance/lock", { month, locked: !locked }, locked ? "Đã mở khóa bảng công" : "Đã khóa bảng công theo kỳ")}>
            {locked ? "Mở khóa bảng công" : "Khóa bảng công"}
          </button>
        )}
        {locked && <strong style={{ color: "var(--color-danger)" }}>Tháng này đã khóa theo kỳ lương — không sửa được</strong>}
        {viewOnly && <strong style={{ color: "var(--color-danger)" }}>Tài khoản chỉ xem — không sửa được</strong>}
      </div>

      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}

      {sel && selRow && (
        <div className="card" style={{ marginBottom: 10 }}>
          <strong>{selRow.employee.code} · {selRow.employee.fullName}</strong> — ngày {sel.day}
          {selKind === "le" ? " (ngày lễ)" : selKind === "chu_nhat" ? " (chủ nhật)" : ""}
          {readOnly ? <span style={{ marginLeft: 8, color: "var(--color-muted)" }}>Chỉ xem</span> : mode === "work" ? (
            <span style={{ marginLeft: 10, display: "inline-flex", gap: 4 }}>
              <button onClick={() => void saveCell("work", 1)}>1 — đủ công</button>
              <button onClick={() => void saveCell("work", 0.5)}>0,5 — nửa công</button>
              <button onClick={() => void saveCell("work", 0)}>0 — không đi làm</button>
              <button onClick={() => void saveCell("work", null)}>Để trống</button>
            </span>
          ) : mode === "ot" ? (
            <span style={{ marginLeft: 10, display: "inline-flex", gap: 4, alignItems: "center" }}>
              <input type="number" step={0.5} min={0} max={24} value={editNum}
                onChange={(e) => setEditNum(e.target.value)} placeholder={selEntry?.otHours ? String(selEntry.otHours) : "0"} style={{ width: 90 }} aria-label="Giờ tăng ca" /> giờ
              <button className="btn-primary" onClick={() => void saveCell("ot", editNum === "" ? 0 : Number(editNum.replace(",", ".")))}>Lưu</button>
            </span>
          ) : (
            <span style={{ marginLeft: 10, display: "inline-flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
              Chờ việc <input type="number" step={0.5} min={0} max={1} value={editNum} onChange={(e) => setEditNum(e.target.value)} style={{ width: 70 }} aria-label="Ngày chờ việc" /> ngày ·
              Trực đêm <input type="number" step={0.5} min={0} max={24} value={editNight} onChange={(e) => setEditNight(e.target.value)} style={{ width: 70 }} aria-label="Giờ trực đêm" /> giờ
              <button className="btn-primary" onClick={() => void saveExtra()}>Lưu</button>
            </span>
          )}
          {mode === "ot" && <span style={{ marginLeft: 8, color: "var(--color-muted)" }}>Hiện tại: {selEntry?.otHours ? `${num(selEntry.otHours)} giờ` : "chưa có"}</span>}
        </div>
      )}

      {!data ? <p>Đang tải…</p> : data.rows.length === 0 ? (
        <p>Tháng này chưa có nhân viên nào đang làm. Thêm nhân viên ở mục Nhân viên trước.</p>
      ) : (
        <>
        <div className="legend" aria-label="Chú thích lưới chấm công">
          <span><span className="swatch" style={{ background: "var(--color-accent-bg)" }} />Ngày lễ</span>
          <span><span className="swatch" style={{ background: "var(--color-info-bg)" }} />Chủ nhật</span>
          <span><span className="swatch" style={{ background: "var(--color-surface)" }} />Ngoài khoảng làm việc</span>
          <span>Ô công: 1 = đủ công · 0,5 = nửa công · 0 = không đi làm · trống = chưa chấm</span>
        </div>
        <div className="att-wrap">
          <table className="att-grid" style={{ minWidth: "100%" }}>
            <thead>
              <tr>
                <th className="col-name">Nhân viên</th>
                {data.days.map((d) => (
                  <th key={d.day} title={d.kind === "le" ? "Ngày lễ" : d.kind === "chu_nhat" ? "Chủ nhật" : ""}
                    className={d.kind === "le" ? "col-holiday" : d.kind === "chu_nhat" ? "col-sunday" : undefined}
                    style={{ minWidth: 30 }}>
                    {d.day.slice(8)}
                  </th>
                ))}
                <th style={{ padding: "4px 6px" }}>Tổng công</th>
                <th style={{ padding: "4px 6px" }}>CN</th>
                <th style={{ padding: "4px 6px" }}>Lễ (làm)</th>
                <th style={{ padding: "4px 6px" }}>Ngày 0</th>
                <th style={{ padding: "4px 6px" }}>Phép</th>
                <th style={{ padding: "4px 6px" }}>Không lương</th>
                <th style={{ padding: "4px 6px" }}>TC thường</th>
                <th style={{ padding: "4px 6px" }}>TC CN</th>
                <th style={{ padding: "4px 6px" }}>TC lễ</th>
                <th style={{ padding: "4px 6px" }}>Chờ việc</th>
                <th style={{ padding: "4px 6px" }}>Trực đêm</th>
                <th style={{ padding: "4px 6px" }}>Chưa chấm</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.employee.id} style={{ borderTop: "1px solid var(--color-border)" }}>
                  <th className="col-name">
                    {r.employee.code} · {r.employee.fullName}
                  </th>
                  {data.days.map((d) => {
                    const e = r.entries[d.day];
                    const out = d.day < r.employee.startDate || (r.employee.endDate !== null && d.day > r.employee.endDate);
                    const isSel = sel?.empId === r.employee.id && sel?.day === d.day;
                    return (
                      <td key={d.day}
                        className={d.kind === "le" ? "col-holiday" : d.kind === "chu_nhat" ? "col-sunday" : undefined}
                        onClick={() => { if (!out) onPickCell(r.employee.id, d.day, e); }}
                        style={{
                          cursor: out ? "default" : "pointer",
                          background: out ? "var(--color-surface)" : undefined,
                          outline: isSel ? "2px solid var(--color-primary)" : undefined, fontSize: mode === "extra" ? 11 : 13,
                        }}>
                        {out ? "·" : cellText(e)}
                      </td>
                    );
                  })}
                  <td className="num">{num(r.summary.totalWork)}</td>
                  <td className="num">{num(r.summary.sundayWork)}</td>
                  <td className="num">{num(r.summary.holidayWork)}</td>
                  <td className="num">{num(r.summary.zeroDays)}</td>
                  <td className="num">{num(r.summary.paidLeaveDays)}</td>
                  <td className="num">{num(r.summary.unpaidDays)}</td>
                  <td className="num">{num(r.summary.otNormal)}</td>
                  <td className="num">{num(r.summary.otSunday)}</td>
                  <td className="num">{num(r.summary.otHoliday)}</td>
                  <td className="num">{num(r.summary.waitingDays)}</td>
                  <td className="num">{num(r.summary.nightHours)}</td>
                  <td className="num" style={{ color: r.summary.unmarked ? "var(--color-danger)" : undefined }}>{num(r.summary.unmarked)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}

      {data && data.imports.length > 0 && (
        <p style={{ color: "var(--color-muted)", fontSize: 13 }}>
          Lần import gần nhất: {data.imports[0].fileName} · bởi {data.imports[0].importedBy} · lúc {new Date(data.imports[0].createdAt).toLocaleString("vi-VN")} — báo cáo đối chiếu lưu trong Nhật ký / bản ghi import.
        </p>
      )}

      {preview && (
        <div role="dialog" aria-label="Xem trước import" className="modal-backdrop">
          <div className="modal-card modal-wide">
            <h2 style={{ marginTop: 0, fontSize: 17 }}>Xem trước import — {fileName}</h2>
            {!preview.monthMatch && (
              <p role="alert" style={{ color: "var(--color-danger)" }}>
                Cảnh báo: file ghi tháng {preview.fileMonth} nhưng đang import vào tháng {month}. Kiểm tra lại trước khi xác nhận.
              </p>
            )}
            <table style={{ borderCollapse: "collapse", fontSize: 13, width: "100%" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", padding: 5 }}>Người trong file</th>
                  <th style={{ textAlign: "left", padding: 5 }}>Ghép hồ sơ</th>
                  <th style={{ padding: 5 }}>Tổng NC (app / file)</th>
                  <th style={{ padding: 5 }}>Tổng TC (app / file)</th>
                  <th style={{ padding: 5 }}>CN (app / file)</th>
                  <th style={{ textAlign: "left", padding: 5 }}>Chênh lệch &amp; giá trị lạ</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.name} style={{ borderTop: "1px solid var(--color-border)", background: r.diffs.length || r.weird.length ? "var(--color-accent-bg)" : undefined }}>
                    <td style={{ padding: 5 }}>{r.name}</td>
                    <td style={{ padding: 5 }}>
                      {r.employeeLabel ?? (
                        <select value={assign[r.name] ?? ""} onChange={(e) => setAssign({ ...assign, [r.name]: e.target.value })} aria-label={`Chỉ định hồ sơ cho ${r.name}`}>
                          <option value="">— Chưa khớp, chọn hồ sơ —</option>
                          {data?.rows.map((x) => <option key={x.employee.id} value={x.employee.id}>{x.employee.code} · {x.employee.fullName}</option>)}
                        </select>
                      )}
                    </td>
                    <td className="num">{num(r.computed.nc)} / {r.file.nc ?? "—"}</td>
                    <td className="num">{num(r.computed.tc)} / {r.file.tc ?? "—"}</td>
                    <td className="num">{num(r.computed.cn)} / {r.file.cn ?? "—"}</td>
                    <td style={{ padding: 5 }}>
                      {r.diffs.map((d) => <div key={d} style={{ color: "var(--color-danger)" }}>{d}</div>)}
                      {r.weird.map((w) => <div key={w.day + w.raw} style={{ color: "var(--color-danger)" }}>Ngày {w.day.slice(8)}: giá trị lạ «{w.raw}» — sẽ để trống</div>)}
                      {r.skippedDays.length > 0 && <div style={{ color: "var(--color-danger)" }}>Bỏ qua {r.skippedDays.length} ô ngoài khoảng làm việc (ngày {r.skippedDays.map((d) => d.slice(8)).join(", ")}) — trước ngày vào/sau ngày nghỉ, không lưu</div>}
                      {!r.diffs.length && !r.weird.length && !r.skippedDays.length && <span style={{ color: "var(--color-muted)" }}>Khớp</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.unmatchedNames.length > 0 && (
              <p style={{ color: "var(--color-danger)" }}>Chưa khớp hồ sơ: {preview.unmatchedNames.join(", ")} — chỉ định hồ sơ ở cột Ghép, người không được chỉ định sẽ không được import (app không tự tạo hồ sơ).</p>
            )}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button onClick={() => setPreview(null)}>Hủy</button>
              <button className="btn-primary" onClick={() => void confirmImport()}>Xác nhận import (thay thế tháng này)</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
