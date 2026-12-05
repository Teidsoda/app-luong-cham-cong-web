"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/components/custom/api";
import { useToast } from "@/components/custom/toast";

type Rec = { id: string; kind: string; filename: string | null; note: string | null; createdBy: string; createdAt: string };

export default function BackupClient() {
  const toast = useToast();
  const [records, setRecords] = useState<Rec[]>([]);
  const [error, setError] = useState<string | null>(null);
  const jsonFileRef = useRef<HTMLInputElement>(null);
  const [jsonConfirm, setJsonConfirm] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api<{ records: Rec[] }>(`/api/backup`, { method: "POST" });
      setRecords(data.records);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function restoreJson() {
    setError(null);
    const file = jsonFileRef.current?.files?.[0];
    if (!file) { setError("Chưa chọn file dự phòng JSON để khôi phục"); return; }
    const form = new FormData();
    form.append("file", file);
    form.append("confirm", "true");
    try {
      const res = await fetch("/api/backup/json", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message ?? "Khôi phục JSON thất bại");
      toast("Đã khôi phục dữ liệu từ file dự phòng JSON.");
      setJsonConfirm(false);
      void load();
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <main style={{ padding: 16, maxWidth: 860 }}>
      <h1 style={{ fontSize: 20, marginBottom: 4 }}>Sao lưu / Khôi phục</h1>
      <p style={{ color: "var(--color-muted)", marginTop: 0 }}>
        Dữ liệu của app nằm ở một nguồn duy nhất trên máy chủ và được sao lưu tự động hằng ngày
        ra ngoài máy chủ. Trong app, Quản trị có thể xuất thêm một bản dự phòng JSON để cất giữ,
        và khôi phục toàn bộ dữ liệu từ bản JSON đó khi cần.
      </p>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}

      <section style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>Xuất bản dự phòng JSON</h2>
        <p>
          <a href="/api/backup/json" download>
            <button type="button" style={{ padding: "8px 14px", cursor: "pointer" }}>Tải bản dự phòng JSON</button>
          </a>
        </p>
        <h2 style={{ fontSize: 16 }}>Khôi phục từ bản dự phòng JSON</h2>
        <p>
          <input ref={jsonFileRef} type="file" accept=".json" data-testid="restore-json-file" />
        </p>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
          <input type="checkbox" checked={jsonConfirm} onChange={(e) => setJsonConfirm(e.target.checked)} />
          Tôi hiểu khôi phục từ JSON sẽ thay toàn bộ dữ liệu hiện tại.
        </label>
        <button type="button" disabled={!jsonConfirm} onClick={restoreJson} style={{ padding: "8px 14px", cursor: "pointer" }}>
          Khôi phục từ JSON
        </button>
      </section>

      <section>
        <h2 style={{ fontSize: 16 }}>Sổ sao lưu / khôi phục</h2>
        {records.length === 0 ? <p style={{ color: "var(--color-muted)" }}>Chưa có lần sao lưu/khôi phục nào.</p> : (
          <table>
            <thead><tr><th>Lúc</th><th>Loại</th><th>File</th><th>Người thực hiện</th><th>Ghi chú</th></tr></thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.createdAt).toLocaleString("vi-VN")}</td>
                  <td>{r.kind === "json_export" ? "Dự phòng JSON (tải)" : r.kind === "json_restore" ? "Khôi phục từ JSON" : r.kind}</td>
                  <td>{r.filename ?? "—"}</td>
                  <td>{r.createdBy}</td>
                  <td>{r.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
