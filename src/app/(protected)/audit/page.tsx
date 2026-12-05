"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/components/custom/api";

type Row = { id: string; actorUsername: string; actorRole: string; action: string; entityType: string; entityLabel: string | null; details: unknown; createdAt: string };
const ACTIONS = ["", "LOGIN", "USER_CREATE", "USER_UPDATE", "EMPLOYEE_CREATE", "EMPLOYEE_UPDATE", "EMPLOYEE_MONEY_CHANGE", "EMPLOYEE_STATUS_CHANGE", "EMPLOYEE_VIEW_CCCD", "DEPENDENT_ADD", "DEPENDENT_UPDATE", "DEPENDENT_REMOVE", "REGIME_PARAM_ADD", "HOLIDAY_ADD", "HOLIDAY_REMOVE", "BACKUP_EXPORT", "BACKUP_RESTORE"];

export default function AuditPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pageSize = 20;
  const load = useCallback(async () => {
    try {
      const data = await api<{ rows: Row[]; total: number }>(`/api/audit?page=${page}&pageSize=${pageSize}${action ? `&action=${action}` : ""}`);
      setRows(data.rows); setTotal(data.total);
    } catch (e) { setError((e as Error).message); }
  }, [page, action]);
  useEffect(() => { void load(); }, [load]);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <section aria-label="Nhật ký hệ thống">
      <h1>Nhật ký hệ thống</h1>
      <p style={{ color: "var(--color-muted)" }}>Mọi thao tác xem CCCD đầy đủ, sửa hồ sơ, đổi mức tiền, đổi tham số và sao lưu/khôi phục đều có dòng nhật ký ở đây.</p>
      <label>Lọc theo hành động
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} style={{ padding: 7, marginLeft: 8 }}>
          {ACTIONS.map((a) => <option key={a} value={a}>{a === "" ? "Tất cả" : a}</option>)}
        </select></label>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14, marginTop: 12 }}>
        <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--color-border)" }}>
          <th style={{ padding: 6 }}>Lúc</th><th>Ai</th><th>Vai</th><th>Hành động</th><th>Đối tượng</th><th>Chi tiết</th>
        </tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id} style={{ borderBottom: "1px solid var(--color-border)", verticalAlign: "top" }}>
            <td style={{ padding: 6, whiteSpace: "nowrap" }}>{new Date(r.createdAt).toLocaleString("vi-VN")}</td>
            <td>{r.actorUsername}</td><td>{r.actorRole === "admin" ? "Quản trị" : "Kế toán"}</td>
            <td>{r.action}</td><td>{r.entityLabel ?? r.entityType}</td>
            <td style={{ maxWidth: 380, overflowWrap: "anywhere", color: "var(--color-muted)" }}>{r.details ? JSON.stringify(r.details) : ""}</td>
          </tr>))}
          {rows.length === 0 && <tr><td colSpan={6} style={{ padding: 8, color: "var(--color-muted)" }}>Chưa có dòng nhật ký nào.</td></tr>}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, marginTop: 10, alignItems: "center" }}>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)} style={{ padding: "6px 10px" }}>Trang trước</button>
        <span>Trang {page}/{pages} · tổng {total} dòng</span>
        <button disabled={page >= pages} onClick={() => setPage(page + 1)} style={{ padding: "6px 10px" }}>Trang sau</button>
      </div>
    </section>
  );
}
