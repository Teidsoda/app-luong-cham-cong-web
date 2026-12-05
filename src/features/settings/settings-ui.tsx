"use client";
import { useEffect, useState } from "react";
import { api } from "@/components/custom/api";
import { useToast } from "@/components/custom/toast";

type SettingsView = { orgName: string };

export default function SettingsClient() {
  const toast = useToast();
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<SettingsView>("/api/settings").then((v) => {
      setOrgName(v.orgName ?? "");
    }).catch((e) => setError((e as Error).message));
  }, []);

  async function save() {
    setError(null);
    try {
      await api("/api/settings", { method: "PUT", body: JSON.stringify({ orgName }) });
      toast("Đã lưu cài đặt.");
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <main style={{ padding: 16, maxWidth: 720 }}>
      <h1 style={{ fontSize: 20, marginBottom: 4 }}>Cài đặt</h1>
      <p style={{ color: "var(--color-muted)", marginTop: 0 }}>
        Cài đặt chung của hệ thống, lưu trong cơ sở dữ liệu — mọi người dùng đều thấy cùng một cài đặt.
        Quyền sửa dữ liệu của từng tài khoản (chỉ xem hay được sửa) đặt ở mục Người dùng.
      </p>
      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}

      <section style={{ border: "1px solid var(--color-border)", borderRadius: 8, padding: 12, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>Đơn vị sử dụng app</h2>
        <label style={{ display: "block" }}>
          Tên đơn vị (in ở đầu phiếu lương — để trống thì không in):{" "}
          <input style={{ padding: "6px 8px", borderRadius: 6, border: "1px solid var(--color-border)", minWidth: 320 }}
            value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Ví dụ: Công ty TNHH …" />
        </label>
      </section>

      <button type="button" onClick={save} style={{ padding: "8px 16px", cursor: "pointer" }}>Lưu cài đặt</button>
    </main>
  );
}
