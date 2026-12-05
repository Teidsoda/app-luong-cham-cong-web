"use client";
import { useCallback, useEffect, useState } from "react";
import { api, fmt } from "@/components/custom/api";

type Param = {
  id: string; paramKey: string; name: string; paramGroup: string; unit: string;
  valueNum: number | null; valueText: string | null; effectiveFromMonth: string;
  legalBasis: string; note: string | null; createdBy: string;
};
type Holiday = { id: string; day: string; name: string; year: number };

const inp: React.CSSProperties = { display: "block", width: "100%", padding: 7, marginTop: 3 };

function formatValue(p: Param): string {
  if (p.unit === "json") {
    if (!p.valueText) return "—";
    try {
      const arr = JSON.parse(p.valueText) as { upTo: number | null; rate: number }[];
      return arr.map((b, i) => b.upTo === null
        ? `Trên ${fmt(arr[i - 1]?.upTo ?? 0)}đ: ${b.rate}%`
        : `Đến ${fmt(b.upTo)}đ: ${b.rate}%`).join(" · ");
    } catch { return p.valueText; }
  }
  if (p.valueNum === null) return "Chưa khai báo";
  if (p.unit === "percent") return `${fmt(p.valueNum)}%`;
  if (p.unit === "vnd") return `${fmt(p.valueNum)}đ`;
  if (p.unit === "days") return `${fmt(p.valueNum)} ngày`;
  if (p.unit === "multiplier") return `${fmt(p.valueNum)} lần`;
  if (p.unit === "flag") return p.valueNum === 1 ? "Bật" : "Tắt";
  return String(p.valueNum);
}

export default function RegimeClient() {
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [params, setParams] = useState<Param[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<Param | null>(null);
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [history, setHistory] = useState<Param[]>([]);
  const [year, setYear] = useState(now.getFullYear());
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [hol, setHol] = useState({ day: "", name: "" });

  const loadParams = useCallback(async () => {
    try {
      const data = await api<{ params: Param[] }>(`/api/regime?month=${month}`);
      setParams(data.params);
    } catch (e) { setError((e as Error).message); }
  }, [month]);
  const loadHolidays = useCallback(async () => {
    try {
      const data = await api<{ holidays: Holiday[] }>(`/api/holidays?year=${year}`);
      setHolidays(data.holidays);
    } catch (e) { setError((e as Error).message); }
  }, [year]);
  useEffect(() => { void loadParams(); }, [loadParams]);
  useEffect(() => { void loadHolidays(); }, [loadHolidays]);

  async function showHistory(key: string) {
    const data = await api<{ history: Param[] }>(`/api/regime/history?key=${encodeURIComponent(key)}`);
    setHistory(data.history); setHistoryKey(key);
  }
  async function addHoliday() {
    try {
      await api(`/api/holidays`, { method: "POST", body: JSON.stringify(hol) });
      setHol({ day: "", name: "" }); await loadHolidays();
    } catch (e) { setError((e as Error).message); }
  }
  async function removeHoliday(id: string) {
    await api(`/api/holidays/${id}`, { method: "DELETE" });
    await loadHolidays();
  }

  const groups = [...new Set(params.map((p) => p.paramGroup))];
  return (
    <section aria-label="Chế độ">
      <h1>Chế độ</h1>
      <p style={{ color: "var(--color-muted)", maxWidth: 860 }}>
        Mọi tỉ lệ, hệ số, hạn mức dùng khi tính lương đều nằm ở đây — tab Tính lương chỉ đọc, không chứa số cứng.
        Đổi một tham số bằng cách <strong>thêm dòng hiệu lực mới</strong>: giá trị của các tháng trước không đổi.
        Mỗi tham số đều ghi căn cứ văn bản và mốc hiệu lực.
      </p>
      <label>Xem giá trị hiệu lực tại tháng
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ padding: 7, marginLeft: 8 }} />
      </label>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}

      {groups.map((g) => (
        <div key={g}>
          <h2 style={{ fontSize: 17 }}>{g}</h2>
          <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }} data-testid={`regime-group-${g}`}>
            <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--color-border)" }}>
              <th style={{ padding: 6 }}>Tham số</th><th style={{ textAlign: "right" }}>Giá trị tại {month}</th>
              <th>Hiệu lực từ</th><th>Căn cứ văn bản</th><th>Ghi chú</th><th></th>
            </tr></thead>
            <tbody>
              {params.filter((p) => p.paramGroup === g).map((p) => (
                <tr key={p.id} style={{ borderBottom: "1px solid var(--color-border)", verticalAlign: "top" }}>
                  <td style={{ padding: 6 }}>{p.name}</td>
                  <td className="num" style={{ maxWidth: 320, overflowWrap: "anywhere" }}>{formatValue(p)}</td>
                  <td>{p.effectiveFromMonth}</td>
                  <td style={{ maxWidth: 320 }}>{p.legalBasis}</td>
                  <td style={{ maxWidth: 220, color: "var(--color-muted)" }}>{p.note ?? ""}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn-sm" style={{ padding: "3px 8px" }} onClick={() => setAdding(p)}>Thêm dòng hiệu lực</button>{" "}
                    <button className="btn-sm" style={{ padding: "3px 8px" }} onClick={() => void showHistory(p.paramKey)}>Lịch sử</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {historyKey && (
        <div style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 14, marginTop: 14 }}>
          <h3 style={{ marginTop: 0 }}>Lịch sử hiệu lực — {history[0]?.name ?? historyKey}
            <button className="btn-sm" style={{ marginLeft: 10, padding: "3px 8px" }} onClick={() => setHistoryKey(null)}>Đóng</button></h3>
          <ul style={{ fontSize: 14 }}>
            {history.map((h) => (
              <li key={h.id}>Từ {h.effectiveFromMonth}: <strong>{formatValue(h)}</strong> — {h.legalBasis} (nhập bởi {h.createdBy})</li>
            ))}
          </ul>
        </div>
      )}

      {adding && <AddParamForm param={adding} onClose={() => setAdding(null)} onSaved={() => { setAdding(null); void loadParams(); }} />}

      <h2 style={{ fontSize: 17, marginTop: 28 }}>Lịch lễ theo năm</h2>
      <p style={{ color: "var(--color-muted)", maxWidth: 860 }}>
        Khung mặc định theo Điều 112 Bộ luật Lao động 2019 — tổng 11 ngày: Tết Dương lịch 1 · Tết Âm lịch 5 ·
        Giỗ Tổ Hùng Vương 1 · 30/4 1 · Quốc tế Lao động 1/5 1 · Quốc khánh 2. Ngày cụ thể khai theo từng năm
        (Tết Âm lịch và lịch nghỉ chính thức thay đổi theo năm).
      </p>
      <label>Năm <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} style={{ padding: 7, marginLeft: 8, width: 110 }} /></label>
      <ul style={{ fontSize: 14 }}>
        {holidays.map((h) => (
          <li key={h.id}>{h.day} — {h.name}
            <button className="btn-sm" style={{ marginLeft: 8, padding: "2px 8px" }} onClick={() => void removeHoliday(h.id)}>Xóa</button></li>
        ))}
        {holidays.length === 0 && <li style={{ color: "var(--color-muted)" }}>Chưa khai ngày lễ nào cho năm {year}.</li>}
      </ul>
      <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
        <label>Ngày<input style={inp} type="date" value={hol.day} onChange={(e) => setHol({ ...hol, day: e.target.value })} /></label>
        <label>Tên ngày lễ<input style={inp} value={hol.name} onChange={(e) => setHol({ ...hol, name: e.target.value })} placeholder="Ví dụ: Tết Dương lịch" /></label>
        <button onClick={() => void addHoliday()}>Thêm ngày lễ</button>
      </div>
    </section>
  );
}

function AddParamForm({ param, onClose, onSaved }: { param: Param; onClose: () => void; onSaved: () => void }) {
  const next = new Date(); next.setMonth(next.getMonth() + 1);
  const [value, setValue] = useState(param.unit === "json" ? (param.valueText ?? "") : (param.valueNum?.toString() ?? ""));
  const [from, setFrom] = useState(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`);
  const [basis, setBasis] = useState(param.legalBasis);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    try {
      const body: Record<string, unknown> = {
        paramKey: param.paramKey, name: param.name, paramGroup: param.paramGroup, unit: param.unit,
        effectiveFromMonth: from, legalBasis: basis, note: note || null,
      };
      if (param.unit === "json") body.valueText = value;
      else body.valueNum = value.trim() === "" ? null : Number(value);
      await api(`/api/regime`, { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (e) { setError((e as Error).message); }
  }
  return (
    <div role="dialog" aria-modal="true" aria-label="Thêm dòng hiệu lực"
      className="modal-backdrop">
      <div className="modal-card">
        <h2 style={{ marginTop: 0 }}>Thêm dòng hiệu lực — {param.name}</h2>
        <p style={{ color: "var(--color-muted)", fontSize: 13 }}>Dòng cũ giữ nguyên: các kỳ thuộc tháng trước mốc hiệu lực mới vẫn tính theo giá trị cũ.</p>
        <label>Giá trị mới {param.unit === "percent" ? "(%)" : param.unit === "vnd" ? "(đồng)" : ""}
          {param.unit === "json"
            ? <textarea style={inp} rows={4} value={value} onChange={(e) => setValue(e.target.value)} />
            : <input style={inp} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />}</label>
        <label>Hiệu lực từ tháng *<input style={inp} type="month" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Căn cứ văn bản *<input style={inp} value={basis} onChange={(e) => setBasis(e.target.value)} /></label>
        <label>Ghi chú<input style={inp} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <button className="btn-primary" onClick={() => void submit()}>Lưu dòng hiệu lực</button>
          <button onClick={onClose}>Hủy</button>
        </div>
      </div>
    </div>
  );
}
