"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/components/custom/api";
import { useToast } from "@/components/custom/toast";

type User = { id: string; username: string; displayName: string; role: string; isActive: boolean; viewOnly: boolean };
const inp: React.CSSProperties = { display: "block", width: "100%", padding: 7, marginTop: 3 };

export default function UsersClient() {
  const toast = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ username: "", displayName: "", password: "", role: "accountant", viewOnly: false });

  const load = useCallback(async () => {
    try {
      const data = await api<{ users: User[] }>(`/api/users`);
      setUsers(data.users);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function create() {
    setError(null);
    try {
      await api(`/api/users`, { method: "POST", body: JSON.stringify(form) });
      toast("Đã tạo tài khoản.");
      setForm({ username: "", displayName: "", password: "", role: "accountant", viewOnly: false });
      await load();
    } catch (e) { setError((e as Error).message); }
  }
  async function patch(id: string, body: Record<string, unknown>) {
    setError(null);
    try { await api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify(body) }); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  async function resetPassword(id: string) {
    const pw = window.prompt("Nhập mật khẩu mới (tối thiểu 8 ký tự):");
    if (!pw) return;
    await patch(id, { password: pw });
  }

  return (
    <section aria-label="Quản trị người dùng">
      <h1>Người dùng</h1>
      <p style={{ color: "var(--color-muted)" }}>Chỉ vai Quản trị vào được mục này. App có đúng 2 vai: Quản trị và Kế toán.</p>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
      <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 14 }}>
        <thead><tr style={{ textAlign: "left", borderBottom: "2px solid var(--color-border)" }}>
          <th style={{ padding: 6 }}>Tên đăng nhập</th><th>Họ tên</th><th>Vai</th><th>Quyền sửa dữ liệu</th><th>Trạng thái</th><th></th>
        </tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id} style={{ borderBottom: "1px solid var(--color-border)" }}>
            <td style={{ padding: 6 }}>{u.username}</td><td>{u.displayName}</td>
            <td>
              <select value={u.role} onChange={(e) => void patch(u.id, { role: e.target.value })} style={{ padding: 5 }}>
                <option value="admin">Quản trị</option>
                <option value="accountant">Kế toán</option>
              </select>
            </td>
            <td>{u.viewOnly ? <span className="pill pill-info">Chỉ xem</span> : <span className="pill pill-success">Được sửa</span>}</td>
            <td>{u.isActive ? <span className="pill pill-success">Đang hoạt động</span> : <span className="pill pill-danger">Đã khóa</span>}</td>
            <td style={{ whiteSpace: "nowrap" }}>
              <button className="btn-sm" style={{ padding: "3px 8px" }} onClick={() => void patch(u.id, { viewOnly: !u.viewOnly })}>{u.viewOnly ? "Cho sửa" : "Chỉ xem"}</button>{" "}
              <button className="btn-sm" style={{ padding: "3px 8px" }} onClick={() => void patch(u.id, { isActive: !u.isActive })}>{u.isActive ? "Khóa" : "Mở khóa"}</button>{" "}
              <button className="btn-sm" style={{ padding: "3px 8px" }} onClick={() => void resetPassword(u.id)}>Đặt lại mật khẩu</button>
            </td>
          </tr>))}
        </tbody>
      </table>
      <h2 style={{ fontSize: 16 }}>Thêm tài khoản</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10, maxWidth: 900 }}>
        <label>Tên đăng nhập<input style={inp} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
        <label>Họ tên hiển thị<input style={inp} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} /></label>
        <label>Mật khẩu<input style={inp} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <label>Vai
          <select style={inp} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="accountant">Kế toán</option>
            <option value="admin">Quản trị</option>
          </select></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={form.viewOnly} onChange={(e) => setForm({ ...form, viewOnly: e.target.checked })} />
          Tài khoản chỉ xem (không sửa được dữ liệu, kể cả vai Quản trị)
        </label>
      </div>
      <button className="btn-primary" style={{ marginTop: 10 }} onClick={() => void create()}>Tạo tài khoản</button>
    </section>
  );
}
