"use client";
import { useCallback, useEffect, useState } from "react";
import { formatVnd, currentMonth } from "@/lib/labels";

interface Item { id: string; code: string; name: string; taxable: number; inInsuranceBase: number; mealCapApplies: number }
interface Resolved {
  itemId: string; code: string; name: string; taxable: boolean; inInsuranceBase: boolean;
  mealCapApplies: boolean; assigned: boolean; monthlyAmount: number | null;
}
interface GridRow { employee: { id: string; code: string; fullName: string; position: string }; allowances: Resolved[] }
interface Grid { items: Item[]; rows: GridRow[]; common: Record<string, number | null> }

const inp: React.CSSProperties = { padding: "5px 7px", borderRadius: 6, border: "1px solid var(--color-border)", width: 130, textAlign: "right" };

export default function AllowancesClient({ viewOnly }: { viewOnly: boolean }) {
  const [month, setMonth] = useState(currentMonth());
  const [grid, setGrid] = useState<Grid | null>(null);
  const [msg, setMsg] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const r = await fetch(`/api/allowances?month=${month}`);
    if (r.ok) setGrid(await r.json());
  }, [month]);
  useEffect(() => { void load(); }, [load]);

  async function post(body: Record<string, unknown>) {
    const r = await fetch("/api/allowances", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { setMsg(data.message ?? "Có lỗi xảy ra"); return; }
    setMsg("Đã lưu.");
    await load();
  }

  if (!grid) return <p>Đang tải…</p>;
  return (
    <div>
      <h1>Phụ cấp</h1>
      <p style={{ color: "var(--color-muted)", maxWidth: 760 }}>
        DNME có 4 khoản phụ cấp. Mức tiền là số tiền THÁNG ước lượng cho từng người — app tự chia lại
        theo ngày công thực tế khi tính lương (đơn giá ngày = tiền tháng ÷ ngày công chuẩn).
        Đổi mức ở đây áp dụng hiệu lực từ tháng đang chọn, không sửa ngược các kỳ đã chốt.
      </p>
      <label>Tháng đang xem:{" "}
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </label>
      {msg && <p role="status">{msg}</p>}
      {grid.items.map((item) => (
        <section key={item.id} style={{ marginTop: 22, border: "1px solid var(--color-border)", borderRadius: 8, padding: 12 }}>
          <h2 style={{ marginTop: 0 }}>{item.name}
            {item.code === "an_trua" && <span style={{ color: "var(--color-muted)", fontSize: 13 }}> — phụ cấp không chịu thuế trên phiếu; các khoản còn lại là phụ cấp chịu thuế</span>}
          </h2>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
            <span>Mức chung/tháng: <strong className="num">{formatVnd(grid.common[item.id])}</strong></span>
            {!viewOnly && <>
              <input style={inp} inputMode="numeric" placeholder="Đặt mức chung mới"
                value={drafts[`common|${item.id}`] ?? ""}
                onChange={(e) => setDrafts({ ...drafts, [`common|${item.id}`]: e.target.value })} />
              <button onClick={() => post({
                action: "amount", itemId: item.id, employeeId: null,
                amount: Number(drafts[`common|${item.id}`] ?? 0), fromMonth: month,
              })}>Lưu mức chung từ {month}</button>
              <label><input type="checkbox" checked={item.taxable === 1}
                onChange={(e) => post({ action: "flags", itemId: item.id, taxable: e.target.checked, inInsuranceBase: item.inInsuranceBase === 1 })} /> Chịu thuế TNCN</label>
              <label><input type="checkbox" checked={item.inInsuranceBase === 1}
                onChange={(e) => post({ action: "flags", itemId: item.id, taxable: item.taxable === 1, inInsuranceBase: e.target.checked })} /> Cộng vào căn cứ bảo hiểm</label>
            </>}
          </div>
          <table style={{ borderCollapse: "collapse", width: "100%", maxWidth: 860 }}>
            <thead><tr>
              <th style={{ textAlign: "left" }}>Nhân viên</th><th>Áp dụng</th>
              <th style={{ textAlign: "right" }}>Mức riêng/tháng</th>
              <th style={{ textAlign: "right" }}>Mức hiệu lực tháng này</th><th></th>
            </tr></thead>
            <tbody>
              {grid.rows.map((row) => {
                const a = row.allowances.find((x) => x.itemId === item.id)!;
                const key = `own|${item.id}|${row.employee.id}`;
                return (
                  <tr key={row.employee.id} style={{ borderTop: "1px solid var(--color-border)" }}>
                    <td>{row.employee.code} · {row.employee.fullName}</td>
                    <td style={{ textAlign: "center" }}>
                      <input type="checkbox" disabled={viewOnly} checked={a.assigned}
                        onChange={(e) => post({ action: "assignment", itemId: item.id, employeeId: row.employee.id, fromMonth: month, assigned: e.target.checked })} />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <input style={inp} inputMode="numeric" disabled={viewOnly || !a.assigned}
                        placeholder="(mức chung)"
                        value={drafts[key] ?? ""}
                        onChange={(e) => setDrafts({ ...drafts, [key]: e.target.value })} />
                    </td>
                    <td className="num" style={{ textAlign: "right" }}>{a.assigned ? formatVnd(a.monthlyAmount) : "—"}</td>
                    <td>{!viewOnly && a.assigned && <button onClick={() => post({
                      action: "amount", itemId: item.id, employeeId: row.employee.id,
                      amount: Number(drafts[key] ?? 0), fromMonth: month,
                    })}>Lưu mức riêng</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
