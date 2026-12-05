"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const res = await signIn("credentials", { username, password, redirect: false });
    setBusy(false);
    if (res?.error) { setError("Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã bị khóa."); return; }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="login-wrap">
    <div className="card login-card">
      <div className="app-name">Tính lương &amp; Chấm công</div>
      <p style={{ color: "var(--color-muted)", marginTop: 0 }}>Đăng nhập để tiếp tục</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
        <label>Tên đăng nhập
          <input data-testid="login-username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }} />
        </label>
        <label>Mật khẩu
          <input data-testid="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
            style={{ display: "block", width: "100%", padding: 8, marginTop: 4 }} />
        </label>
        {error && <p role="alert" style={{ color: "var(--color-danger)", margin: 0 }}>{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary" style={{ padding: "10px 16px" }}>
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>
    </div>
    </div>
  );
}
