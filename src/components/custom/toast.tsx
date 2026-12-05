"use client";
import { createContext, useCallback, useContext, useRef, useState } from "react";

/**
 * Thong bao toast dung chung (mau tuong tac hoc tu ban mau — SPEC-WEB Muc 7):
 * bao thanh cong/loi ngan o goc duoi phai, tu bien mat. Loi nghiem trong van
 * hien o bang bao loi trong man nhu cu; toast dung cho ket qua thao tac.
 */
type ToastItem = { id: number; text: string; kind: "ok" | "error" };
const ToastCtx = createContext<(text: string, kind?: "ok" | "error") => void>(() => {});

export const useToast = () => useContext(ToastCtx);

export function ToastHost({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = ++seq.current;
    setItems((cur) => [...cur, { id, text, kind }]);
    setTimeout(() => setItems((cur) => cur.filter((t) => t.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={t.kind === "error" ? "toast toast-error" : "toast"} role="status">{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
