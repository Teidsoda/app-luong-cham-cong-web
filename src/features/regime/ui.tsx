"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/components/custom/api";
import { useToast } from "@/components/custom/toast";

/**
 * Man CAI DAT — gia tri hien hanh (Thay doi so 3, SPEC-KHUNG-TINH-MOI Muc 4):
 * thay tab Che do cu (tham so hieu luc theo thang + can cu van ban). Moi gia
 * tri la GIA TRI HIEN HANH duy nhat — sua la ap dung ngay cho moi ky chua
 * chot; ky da chot dong bang phieu nen khong bi tinh lai. Gom: gia tri tinh
 * luong + lich le theo nam + ten don vi.
 */
interface CalcSettings {
  standardWorkdays: number; hoursPerDay: number; otCoefficient: number; weeklyRestDay: number;
  baseSalary: number; regionalMinWage: number;
  bhxhEmp: number; bhytEmp: number; bhtnEmp: number;
  bhxhComp: number; bhytComp: number; bhtnComp: number; unionRate: number;
  personalDeduction: number; dependentDeduction: number; annualLeaveDays: number;
  brackets: { upTo: number | null; rate: number }[];
}
interface Holiday { id: string; day: string; name: string }

const REST_DAYS = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
const inp: React.CSSProperties = { display: "block", width: "100%", padding: 7, marginTop: 3 };

export default function SettingsClient({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast();
  const [s, setS] = useState<CalcSettings | null>(null);
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [newHoliday, setNewHoliday] = useState({ day: "", name: "" });

  const load = useCallback(async () => {
    try {
      const d = await api<{ settings: CalcSettings }>("/api/settings/calc");
      setS(d.settings);
      const o = await api<{ orgName: string }>("/api/settings");
      setOrgName(o.orgName);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const loadHolidays = useCallback(async () => {
    try {
      const d = await api<{ holidays: Holiday[] }>(`/api/holidays?year=${year}`);
      setHolidays(d.holidays);
    } catch (e) { setError((e as Error).message); }
  }, [year]);
  useEffect(() => { void loadHolidays(); }, [loadHolidays]);

  if (!s) return <section><h1>Cài đặt</h1>{error ? <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p> : <p>Đang tải…</p>}</section>;

  const num = (v: string) => (v.trim() === "" ? 0 : Number(v.replace(/[.\s]/g, "")));
  const setNum = (k: keyof CalcSettings) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setS((p) => (p ? { ...p, [k]: num(e.target.value) } : p));
  const setRaw = (k: keyof CalcSettings) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setS((p) => (p ? { ...p, [k]: e.target.value === "" ? 0 : Number(e.target.value) } : p));

  async function saveCalc() {
    setError(null);
    try {
      const d = await api<{ settings: CalcSettings }>("/api/settings/calc", { method: "PUT", body: JSON.stringify(s) });
      setS(d.settings);
      toast("Đã lưu cài đặt — áp dụng ngay cho các kỳ chưa chốt.");
    } catch (e) { setError((e as Error).message); }
  }
  async function saveOrg() {
    setError(null);
    try {
      await api("/api/settings", { method: "PUT", body: JSON.stringify({ orgName }) });
      toast("Đã lưu tên đơn vị.");
    } catch (e) { setError((e as Error).message); }
  }
  async function addHoliday() {
    try {
      await api("/api/holidays", { method: "POST", body: JSON.stringify(newHoliday) });
      setNewHoliday({ day: "", name: "" });
      await loadHolidays();
    } catch (e) { setError((e as Error).message); }
  }
  async function removeHoliday(id: string) {
    await api(`/api/holidays/${id}`, { method: "DELETE" });
    await loadHolidays();
  }

  return (
    <section aria-label="Cài đặt">
      <h1>Cài đặt</h1>
      <p style={{ color: "var(--color-muted)", maxWidth: 760 }}>
        Mỗi giá trị dưới đây là giá trị hiện hành duy nhất — sửa là áp dụng ngay cho mọi kỳ lương <strong>chưa chốt</strong>.
        Kỳ đã chốt giữ nguyên phiếu đã đóng băng, không bị tính lại. Muốn đổi tỉ lệ cho kỳ mới: chốt kỳ cũ trước, rồi mới sửa ở đây.
      </p>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}

      <h2>Giá trị tính lương</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10, maxWidth: 900 }}>
        <label>Công chuẩn (ngày/tháng)<input style={inp} inputMode="numeric" value={s.standardWorkdays} onChange={setRaw("standardWorkdays")} /></label>
        <label>Số giờ trong 1 công<input style={inp} inputMode="numeric" value={s.hoursPerDay} onChange={setRaw("hoursPerDay")} /></label>
        <label>Hệ số tăng ca (chung mọi giờ)<input style={inp} inputMode="decimal" value={s.otCoefficient} onChange={setRaw("otCoefficient")} /></label>
        <label>Ngày nghỉ tuần
          <select style={inp} value={s.weeklyRestDay} onChange={(e) => setS((p) => (p ? { ...p, weeklyRestDay: Number(e.target.value) } : p))}>
            {REST_DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select></label>
        <label>Lương cơ sở (đồng)<input style={inp} inputMode="numeric" value={s.baseSalary} onChange={setNum("baseSalary")} /></label>
        <label>Lương tối thiểu vùng (đồng)<input style={inp} inputMode="numeric" value={s.regionalMinWage} onChange={setNum("regionalMinWage")} /></label>
        <label>Hạn mức phép năm (ngày)<input style={inp} inputMode="numeric" value={s.annualLeaveDays} onChange={setRaw("annualLeaveDays")} /></label>
      </div>
      <p style={{ color: "var(--color-muted)", fontSize: 13, maxWidth: 760 }}>
        Trần đóng BHXH/BHYT = 20 × lương cơ sở · trần BHTN = 20 × lương tối thiểu vùng (app tự suy).
        Lương cơ sở hiện 2.340.000đ — từ 01/7/2026 sửa tay thành 2.530.000đ theo Nghị định 161/2026/NĐ-CP.
      </p>

      <h2>Tỉ lệ bảo hiểm &amp; công đoàn (% trên căn cứ đóng)</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10, maxWidth: 900 }}>
        <label>BHXH — người lao động<input style={inp} inputMode="decimal" value={s.bhxhEmp} onChange={setRaw("bhxhEmp")} /></label>
        <label>BHYT — người lao động<input style={inp} inputMode="decimal" value={s.bhytEmp} onChange={setRaw("bhytEmp")} /></label>
        <label>BHTN — người lao động<input style={inp} inputMode="decimal" value={s.bhtnEmp} onChange={setRaw("bhtnEmp")} /></label>
        <label>BHXH — công ty<input style={inp} inputMode="decimal" value={s.bhxhComp} onChange={setRaw("bhxhComp")} /></label>
        <label>BHYT — công ty<input style={inp} inputMode="decimal" value={s.bhytComp} onChange={setRaw("bhytComp")} /></label>
        <label>BHTN — công ty<input style={inp} inputMode="decimal" value={s.bhtnComp} onChange={setRaw("bhtnComp")} /></label>
        <label>Kinh phí công đoàn — công ty<input style={inp} inputMode="decimal" value={s.unionRate} onChange={setRaw("unionRate")} /></label>
      </div>
      <p style={{ color: "var(--color-muted)", fontSize: 13, maxWidth: 760 }}>
        Nghỉ không lương từ 14 ngày trong tháng trở lên, hoặc không có căn cứ đóng: tháng đó không đóng bảo hiểm cả hai phía.
      </p>

      <h2>Thuế thu nhập cá nhân</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))", gap: 10, maxWidth: 900 }}>
        <label>Giảm trừ bản thân (đồng/tháng)<input style={inp} inputMode="numeric" value={s.personalDeduction} onChange={setNum("personalDeduction")} /></label>
        <label>Giảm trừ mỗi người phụ thuộc (đồng)<input style={inp} inputMode="numeric" value={s.dependentDeduction} onChange={setNum("dependentDeduction")} /></label>
      </div>
      <table style={{ borderCollapse: "collapse", fontSize: 14, marginTop: 6 }}>
        <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--color-border)" }}>
          <th style={{ padding: 5 }}>Bậc</th><th>Thu nhập tính thuế đến (đồng/tháng)</th><th>Thuế suất (%)</th>
        </tr></thead>
        <tbody>
          {s.brackets.map((b, i) => (
            <tr key={i} style={{ borderBottom: "1px solid var(--color-border)" }}>
              <td style={{ padding: 5 }}>{i + 1}</td>
              <td>{b.upTo === null
                ? <span style={{ color: "var(--color-muted)" }}>Trên mức bậc trước (không trần)</span>
                : <input style={{ ...inp, width: 200, display: "inline-block" }} inputMode="numeric" value={b.upTo}
                    onChange={(e) => setS((p) => (p ? { ...p, brackets: p.brackets.map((x, j) => (j === i ? { ...x, upTo: num(e.target.value) } : x)) } : p))} />}</td>
              <td><input style={{ ...inp, width: 90, display: "inline-block" }} inputMode="decimal" value={b.rate}
                onChange={(e) => setS((p) => (p ? { ...p, brackets: p.brackets.map((x, j) => (j === i ? { ...x, rate: e.target.value === "" ? 0 : Number(e.target.value) } : x)) } : p))} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 14 }}>
        <button className="btn-primary" onClick={() => void saveCalc()}>Lưu cài đặt tính lương</button>
      </div>

      <h2 style={{ marginTop: 28 }}>Lịch lễ theo năm</h2>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <label>Năm <input style={{ ...inp, width: 110, display: "inline-block" }} inputMode="numeric" value={year}
          onChange={(e) => setYear(Number(e.target.value) || new Date().getFullYear())} /></label>
        <span style={{ color: "var(--color-muted)", fontSize: 13 }}>{holidays.length} ngày lễ — ngày lễ rơi vào ngày làm việc mà không đi làm được tính là ngày lễ hưởng lương.</span>
      </div>
      <ul style={{ fontSize: 14 }}>
        {holidays.map((h) => (
          <li key={h.id}>{h.day} — {h.name}
            <button className="btn-sm" style={{ marginLeft: 8, padding: "2px 8px" }} onClick={() => void removeHoliday(h.id)}>Xóa</button></li>
        ))}
        {holidays.length === 0 && <li style={{ color: "var(--color-muted)" }}>Chưa có ngày lễ nào trong năm này.</li>}
      </ul>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>Ngày<input style={inp} type="date" value={newHoliday.day} onChange={(e) => setNewHoliday({ ...newHoliday, day: e.target.value })} /></label>
        <label>Tên ngày lễ<input style={inp} value={newHoliday.name} onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })} /></label>
        <button onClick={() => void addHoliday()}>Thêm ngày lễ</button>
      </div>

      <h2 style={{ marginTop: 28 }}>Thông tin đơn vị</h2>
      <div style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }}>
        <label style={{ minWidth: 320 }}>Tên đơn vị (in ở đầu phiếu lương — để trống thì không in)
          <input style={inp} value={orgName} disabled={!isAdmin} onChange={(e) => setOrgName(e.target.value)} /></label>
        {isAdmin && <button className="btn-primary" onClick={() => void saveOrg()}>Lưu tên đơn vị</button>}
      </div>
      {!isAdmin && <p style={{ color: "var(--color-muted)", fontSize: 13 }}>Chỉ vai Quản trị sửa được tên đơn vị.</p>}
    </section>
  );
}
