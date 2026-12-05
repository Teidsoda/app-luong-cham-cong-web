import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tính lương & Chấm công",
  description: "Ứng dụng quản lý chấm công và tính lương nội bộ.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <div className="app-shell">
          <main className="app-main">{children}</main>
          <footer className="app-footer">Bản quyền thuộc DNME</footer>
        </div>
      </body>
    </html>
  );
}
