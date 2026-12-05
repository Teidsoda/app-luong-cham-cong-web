"use client";
import { useCallback, useEffect, useState } from "react";
import { api, fmt } from "@/components/custom/api";
import { useToast } from "@/components/custom/toast";
import { LABOR_TYPES, POSITIONS, PAY_TYPES, MONEY_FIELDS, labelOf } from "@/lib/labels";

type Emp = {
  id: string; code: string; fullName: string; laborType: string; position: string;
  payType: string; birthDate: string | null; phone: string | null; address: string | null;
  bankName: string | null; bankAccount: string | null; cccdMasked: string | null; hasCccd: boolean;
  startDate: string; endDate: string | null; status: string; notes: string | null;
  monthlySalary: number | null; dailyRate: number | null; insuranceBase: number | null;
  dependentCount: number;
};
type Dep = { id: string; fullName: string; relation: string; birthYear: number | null; notes: string | null };
type MoneyRow = { id: string; field: string; oldValue: number | null; newValue: number | null; effectiveMonth: string; changedBy: string; createdAt: string };

const inp: React.CSSProperties = { display: "block", width: "100%", padding: 7, marginTop: 3 };

export default function EmployeesClient() {
  const [rows, setRows] = useState<Emp[]>([]);
  const [status, setStatus] = useState("dang_lam");
  const [q, setQ] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Emp | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ employees: Emp[] }>(`/api/employees?status=${status}&q=${encodeURIComponent(q)}`);
      setRows(data.employees);
    } catch (e) { setError((e as Error).message); }
  }, [status, q]);
  useEffect(() => { void load(); }, [load]);

  return (
    <section aria-label="Nhân viên">
      <h1>Nhân viên</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <input aria-label="Tìm theo tên hoặc mã" placeholder="Tìm theo tên / mã…" value={q} onChange={(e) => setQ(e.target.value)} style={{ padding: 7, minWidth: 220 }} />
        <select aria-label="Lọc trạng thái" value={status} onChange={(e) => setStatus(e.target.value)} style={{ padding: 7 }}>
          <option value="dang_lam">Đang làm</option>
          <option value="da_nghi">Đã nghỉ</option>
          <option value="tat_ca">Tất cả</option>
        </select>
        <button className="btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>Thêm nhân viên</button>
      </div>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
      <div style={{ overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }} data-testid="employee-table">
          <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--color-border)" }}>
            <th style={{ padding: 6 }}>Mã</th><th>Họ tên</th><th>Loại lao động</th><th>Chức vụ</th>
            <th>Hình thức lương</th><th style={{ textAlign: "right" }}>Mức lương / đơn giá</th>
            <th style={{ textAlign: "right" }}>Căn cứ BH</th><th style={{ textAlign: "right" }}>Người phụ thuộc</th><th>Trạng thái</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => setSelected(r.id)} style={{ borderBottom: "1px solid var(--color-border)", cursor: "pointer", background: selected === r.id ? "var(--color-surface)" : undefined }}>
                <td style={{ padding: 6 }}>{r.code}</td>
                <td>{r.fullName}</td>
                <td>{labelOf(LABOR_TYPES, r.laborType)}</td>
                <td>{labelOf(POSITIONS, r.position)}</td>
                <td>{labelOf(PAY_TYPES, r.payType)}</td>
                <td className="num">{r.payType === "luong_thang" ? fmt(r.monthlySalary) : fmt(r.dailyRate)}</td>
                <td className="num">{r.laborType === "thoi_vu" ? "— (thời vụ)" : fmt(r.insuranceBase)}</td>
                <td className="num">{r.dependentCount}</td>
                <td>{r.status === "dang_lam" ? <span className="pill pill-success">Đang làm</span> : <span className="pill">Đã nghỉ</span>}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} style={{ padding: 10, color: "var(--color-muted)" }}>Chưa có nhân viên nào.</td></tr>}
          </tbody>
        </table>
      </div>
      <p style={{ color: "var(--color-muted)", fontSize: 13 }}>Ấn vào một dòng để xem hồ sơ chi tiết, lịch sử mức tiền và người phụ thuộc. Hồ sơ nhân viên không có thao tác xóa — người nghỉ việc chuyển trạng thái «Đã nghỉ».</p>

      {selected && (
        <EmployeeDetail id={selected} onClose={() => setSelected(null)} onChanged={() => void load()}
          onEdit={(emp) => { setEditing(emp); setShowForm(true); }} />
      )}
      {showForm && (
        <EmployeeForm initial={editing} onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); void load(); }} />
      )}
    </section>
  );
}

function EmployeeForm({ initial, onClose, onSaved }: { initial: Emp | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isEdit = !!initial;
  const [f, setF] = useState({
    fullName: initial?.fullName ?? "",
    laborType: initial?.laborType ?? "chinh_thuc",
    position: initial?.position ?? "cong_nhan",
    payType: initial?.payType ?? "luong_thang",
    birthDate: initial?.birthDate ?? "",
    phone: initial?.phone ?? "",
    address: initial?.address ?? "",
    bankName: initial?.bankName ?? "",
    bankAccount: initial?.bankAccount ?? "",
    cccd: "",
    startDate: initial?.startDate ?? "",
    notes: initial?.notes ?? "",
    monthlySalary: initial?.monthlySalary?.toString() ?? "",
    dailyRate: initial?.dailyRate?.toString() ?? "",
    insuranceBase: initial?.insuranceBase?.toString() ?? "",
    moneyEffectiveMonth: new Date().toISOString().slice(0, 7),
  });
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[] | null>(null);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const seasonal = f.laborType === "thoi_vu";

  async function submit(confirm: boolean) {
    setError(null);
    const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(/[.\s]/g, "")));
    const body: Record<string, unknown> = {
      fullName: f.fullName, laborType: f.laborType, position: f.position, payType: f.payType,
      birthDate: f.birthDate || null, phone: f.phone || null, address: f.address || null,
      bankName: f.bankName || null, bankAccount: f.bankAccount || null,
      startDate: f.startDate, notes: f.notes || null, confirmWarnings: confirm,
    };
    if (f.cccd) body.cccd = f.cccd;
    if (!isEdit) {
      body.monthlySalary = f.payType === "luong_thang" ? num(f.monthlySalary) : null;
      body.dailyRate = f.payType === "cong_nhat" ? num(f.dailyRate) : null;
      body.insuranceBase = seasonal ? null : num(f.insuranceBase);
      body.moneyEffectiveMonth = f.moneyEffectiveMonth;
    }
    try {
      if (isEdit) await api(`/api/employees/${initial!.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api(`/api/employees`, { method: "POST", body: JSON.stringify(body) });
      toast(isEdit ? "Đã sửa hồ sơ nhân viên." : "Đã thêm nhân viên.");
      onSaved();
    } catch (e) {
      const err = e as Error & { warnings?: string[]; code?: string };
      if (err.code === "WARNING_CONFIRM_REQUIRED" && err.warnings) { setWarnings(err.warnings); return; }
      setError(err.message);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={isEdit ? "Sửa nhân viên" : "Thêm nhân viên"}
      className="modal-backdrop">
      <div className="modal-card" style={{ maxWidth: 680 }}>
        <h2 style={{ marginTop: 0 }}>{isEdit ? "Sửa hồ sơ nhân viên" : "Thêm nhân viên"}</h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label>Họ và tên *<input style={inp} value={f.fullName} onChange={(e) => set("fullName", e.target.value)} /></label>
          <label>Ngày sinh<input style={inp} type="date" value={f.birthDate} onChange={(e) => set("birthDate", e.target.value)} /></label>
          <label>Loại lao động *
            <select style={inp} value={f.laborType} onChange={(e) => set("laborType", e.target.value)}>
              {LABOR_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
          <label>Chức vụ *
            <select style={inp} value={f.position} onChange={(e) => set("position", e.target.value)}>
              {POSITIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
          <label>Hình thức lương *
            <select style={inp} value={f.payType} onChange={(e) => set("payType", e.target.value)}>
              {PAY_TYPES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select></label>
          <label>Ngày vào làm *<input style={inp} type="date" value={f.startDate} onChange={(e) => set("startDate", e.target.value)} /></label>
          {!isEdit && f.payType === "luong_thang" && (
            <label>Lương tháng (đồng) *<input style={inp} inputMode="numeric" value={f.monthlySalary} onChange={(e) => set("monthlySalary", e.target.value)} /></label>)}
          {!isEdit && f.payType === "cong_nhat" && (
            <label>Đơn giá ngày công (đồng) *<input style={inp} inputMode="numeric" value={f.dailyRate} onChange={(e) => set("dailyRate", e.target.value)} /></label>)}
          {!isEdit && (
            <label>Căn cứ đóng bảo hiểm (đồng)
              <input style={inp} inputMode="numeric" disabled={seasonal} value={seasonal ? "" : f.insuranceBase}
                onChange={(e) => set("insuranceBase", e.target.value)}
                placeholder={seasonal ? "Thợ thời vụ — không đóng bảo hiểm" : ""} /></label>)}
          {!isEdit && (
            <label>Tháng hiệu lực của các mức tiền *<input style={inp} type="month" value={f.moneyEffectiveMonth} onChange={(e) => set("moneyEffectiveMonth", e.target.value)} /></label>)}
          <label>Số điện thoại<input style={inp} value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
          <label>Số CCCD<input style={inp} value={f.cccd} onChange={(e) => set("cccd", e.target.value)} placeholder={isEdit ? "Để trống nếu không đổi" : ""} /></label>
          <label>Ngân hàng<input style={inp} value={f.bankName} onChange={(e) => set("bankName", e.target.value)} /></label>
          <label>Số tài khoản<input style={inp} value={f.bankAccount} onChange={(e) => set("bankAccount", e.target.value)} /></label>
          <label style={{ gridColumn: "1 / -1" }}>Địa chỉ<input style={inp} value={f.address} onChange={(e) => set("address", e.target.value)} /></label>
          <label style={{ gridColumn: "1 / -1" }}>Ghi chú<textarea style={inp} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></label>
        </div>
        {isEdit && <p style={{ color: "var(--color-muted)", fontSize: 13 }}>Mức tiền (lương tháng / đơn giá ngày / căn cứ BH) không sửa tại form này — dùng «Thêm thay đổi mức» trong hồ sơ chi tiết để ghi lịch sử theo tháng hiệu lực.</p>}
        {warnings && (
          <div role="alert" style={{ border: "1px solid var(--color-accent)", borderRadius: 6, padding: 10, marginTop: 10 }}>
            <strong>Cảnh báo:</strong>
            <ul style={{ margin: "6px 0" }}>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
            <button className="btn-primary" onClick={() => void submit(true)}>Vẫn lưu</button>
          </div>
        )}
        {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <button className="btn-primary" onClick={() => void submit(false)}>Lưu</button>
          <button onClick={onClose}>Hủy</button>
        </div>
      </div>
    </div>
  );
}

function EmployeeDetail({ id, onClose, onChanged, onEdit }: {
  id: string; onClose: () => void; onChanged: () => void; onEdit: (e: Emp) => void;
}) {
  const [emp, setEmp] = useState<Emp | null>(null);
  const [deps, setDeps] = useState<Dep[]>([]);
  const [history, setHistory] = useState<MoneyRow[]>([]);
  const [cccd, setCccd] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [money, setMoney] = useState({ field: "monthly_salary", newValue: "", effectiveMonth: new Date().toISOString().slice(0, 7) });
  const [dep, setDep] = useState({ fullName: "", relation: "", birthYear: "", notes: "" });
  const [endDate, setEndDate] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api<{ employee: Emp; dependents: Dep[]; moneyHistory: MoneyRow[] }>(`/api/employees/${id}`);
      setEmp(data.employee); setDeps(data.dependents); setHistory(data.moneyHistory);
    } catch (e) { setError((e as Error).message); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  if (!emp) return <p>{error ?? "Đang tải hồ sơ…"}</p>;
  const seasonal = emp.laborType === "thoi_vu";

  async function reveal() {
    try {
      const data = await api<{ cccd: string | null }>(`/api/employees/${id}/cccd`);
      setCccd(data.cccd ?? "(chưa lưu)");
    } catch (e) { setError((e as Error).message); }
  }
  async function addMoney() {
    try {
      await api(`/api/employees/${id}/money`, { method: "POST", body: JSON.stringify({
        field: money.field, newValue: money.newValue === "" ? null : Number(money.newValue),
        effectiveMonth: money.effectiveMonth,
      })});
      setMoney((m) => ({ ...m, newValue: "" }));
      await load(); onChanged();
    } catch (e) { setError((e as Error).message); }
  }
  async function addDep() {
    try {
      await api(`/api/employees/${id}/dependents`, { method: "POST", body: JSON.stringify({
        fullName: dep.fullName, relation: dep.relation,
        birthYear: dep.birthYear ? Number(dep.birthYear) : null, notes: dep.notes || null,
      })});
      setDep({ fullName: "", relation: "", birthYear: "", notes: "" });
      await load(); onChanged();
    } catch (e) { setError((e as Error).message); }
  }
  async function removeDep(depId: string) {
    await api(`/api/employees/${id}/dependents/${depId}`, { method: "DELETE" });
    await load(); onChanged();
  }
  async function resign() {
    try {
      await api(`/api/employees/${id}/status`, { method: "POST", body: JSON.stringify({ status: "da_nghi", endDate }) });
      await load(); onChanged();
    } catch (e) { setError((e as Error).message); }
  }
  async function reactivate() {
    await api(`/api/employees/${id}/status`, { method: "POST", body: JSON.stringify({ status: "dang_lam" }) });
    await load(); onChanged();
  }

  return (
    <div style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 16, marginTop: 16 }} data-testid="employee-detail">
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <h2 style={{ margin: 0 }}>{emp.code} · {emp.fullName}</h2>
        <span>{emp.status === "dang_lam" ? "Đang làm" : `Đã nghỉ${emp.endDate ? ` từ ${emp.endDate}` : ""}`}</span>
        <span style={{ marginLeft: "auto", display: "flex", gap: 6 }}>
          <button onClick={() => onEdit(emp)}>Sửa hồ sơ</button>
          <button onClick={onClose}>Đóng</button>
        </span>
      </div>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
      <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "4px 16px", fontSize: 14 }}>
        <div><dt>Loại lao động</dt><dd style={{ margin: 0 }}>{labelOf(LABOR_TYPES, emp.laborType)}</dd></div>
        <div><dt>Chức vụ</dt><dd style={{ margin: 0 }}>{labelOf(POSITIONS, emp.position)}</dd></div>
        <div><dt>Hình thức lương</dt><dd style={{ margin: 0 }}>{labelOf(PAY_TYPES, emp.payType)}</dd></div>
        <div><dt>Ngày vào làm</dt><dd style={{ margin: 0 }}>{emp.startDate}</dd></div>
        <div><dt>Điện thoại</dt><dd style={{ margin: 0 }}>{emp.phone ?? "—"}</dd></div>
        <div><dt>Ngân hàng</dt><dd style={{ margin: 0 }}>{emp.bankName ?? "—"} · {emp.bankAccount ?? "—"}</dd></div>
        <div><dt>Số CCCD</dt><dd style={{ margin: 0 }}>
          {cccd ? <span data-testid="cccd-full">{cccd}</span> : <span>{emp.cccdMasked ?? "—"}</span>}
          {emp.hasCccd && !cccd && <button className="btn-sm" style={{ marginLeft: 8, padding: "3px 8px" }} onClick={() => void reveal()}>Xem đầy đủ</button>}
          {cccd && <span style={{ color: "var(--color-muted)", fontSize: 12 }}> (lần xem này đã ghi nhật ký)</span>}
        </dd></div>
        <div><dt>Lương tháng hiện tại</dt><dd className="num" style={{ margin: 0 }}>{fmt(emp.monthlySalary)}</dd></div>
        <div><dt>Đơn giá ngày hiện tại</dt><dd className="num" style={{ margin: 0 }}>{fmt(emp.dailyRate)}</dd></div>
        <div><dt>Căn cứ đóng BH hiện tại</dt><dd className="num" style={{ margin: 0 }}>{seasonal ? "— (thời vụ, không đóng)" : fmt(emp.insuranceBase)}</dd></div>
      </dl>

      <h3>Lịch sử mức tiền (theo tháng hiệu lực)</h3>
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }}>
        <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--color-border)" }}>
          <th style={{ padding: 5 }}>Tháng hiệu lực</th><th>Khoản</th><th style={{ textAlign: "right" }}>Giá trị cũ</th><th style={{ textAlign: "right" }}>Giá trị mới</th><th>Người thay đổi</th>
        </tr></thead>
        <tbody>{history.map((h) => (
          <tr key={h.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
            <td style={{ padding: 5 }}>{h.effectiveMonth}</td>
            <td>{labelOf(MONEY_FIELDS, h.field)}</td>
            <td className="num">{fmt(h.oldValue)}</td>
            <td className="num">{fmt(h.newValue)}</td>
            <td>{h.changedBy}</td>
          </tr>))}
          {history.length === 0 && <tr><td colSpan={5} style={{ padding: 6, color: "var(--color-muted)" }}>Chưa có dòng lịch sử nào.</td></tr>}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10, alignItems: "end" }}>
        <label>Khoản
          <select style={inp} value={money.field} onChange={(e) => setMoney({ ...money, field: e.target.value })}>
            {MONEY_FIELDS.map((o) => <option key={o.value} value={o.value} disabled={seasonal && o.value === "insurance_base"}>{o.label}</option>)}
          </select></label>
        <label>Giá trị mới (đồng)<input style={inp} inputMode="numeric" value={money.newValue} onChange={(e) => setMoney({ ...money, newValue: e.target.value })} /></label>
        <label>Hiệu lực từ tháng *<input style={inp} type="month" value={money.effectiveMonth} onChange={(e) => setMoney({ ...money, effectiveMonth: e.target.value })} /></label>
        <button className="btn-primary" onClick={() => void addMoney()}>Thêm thay đổi mức</button>
      </div>
      {seasonal && <p style={{ color: "var(--color-muted)", fontSize: 13 }}>Thợ thời vụ: ô căn cứ đóng bảo hiểm bị khóa (không đóng bảo hiểm).</p>}

      <h3>Người phụ thuộc ({deps.length})</h3>
      <ul style={{ fontSize: 14 }}>
        {deps.map((d) => (
          <li key={d.id}>{d.fullName} — {d.relation}{d.birthYear ? `, sinh ${d.birthYear}` : ""}{d.notes ? ` · ${d.notes}` : ""}
            <button className="btn-sm" style={{ marginLeft: 8, padding: "2px 8px" }} onClick={() => void removeDep(d.id)}>Xóa</button></li>
        ))}
        {deps.length === 0 && <li style={{ color: "var(--color-muted)" }}>Chưa có người phụ thuộc.</li>}
      </ul>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
        <label>Họ tên<input style={inp} value={dep.fullName} onChange={(e) => setDep({ ...dep, fullName: e.target.value })} /></label>
        <label>Quan hệ<input style={inp} value={dep.relation} onChange={(e) => setDep({ ...dep, relation: e.target.value })} placeholder="Con / Vợ / Chồng…" /></label>
        <label>Năm sinh<input style={inp} inputMode="numeric" value={dep.birthYear} onChange={(e) => setDep({ ...dep, birthYear: e.target.value })} /></label>
        <label>Ghi chú<input style={inp} value={dep.notes} onChange={(e) => setDep({ ...dep, notes: e.target.value })} /></label>
        <button onClick={() => void addDep()}>Thêm người phụ thuộc</button>
      </div>

      <h3>Trạng thái làm việc</h3>
      {emp.status === "dang_lam" ? (
        <div style={{ display: "flex", gap: 8, alignItems: "end" }}>
          <label>Ngày nghỉ việc<input style={inp} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
          <button onClick={() => void resign()}>Chuyển «Đã nghỉ»</button>
        </div>
      ) : (
        <button onClick={() => void reactivate()}>Chuyển lại «Đang làm»</button>
      )}
    </div>
  );
}
