/* GÓI THEME MẪU 2 (QC sở hữu) — layout khung sidebar, thay cho
   src/app/(protected)/layout.tsx hiện tại. Chỉ đổi TRÌNH BÀY: giữ nguyên
   kiểm phiên đăng nhập, vai trò, cờ chỉ-xem và form đăng xuất. */
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import SidebarNav, { type NavItem } from "@/features/shell/sidebar-nav";
import { ToastHost } from "@/components/custom/toast";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const user = session.user as { name?: string | null; username?: string; role?: string; viewOnly?: boolean };
  const isAdmin = user.role === "admin";
  const viewOnly = user.viewOnly ?? false;

  const items: NavItem[] = [
    { href: "/", label: "Trang chính" },
    { href: "/employees", label: "Nhân viên" },
    { href: "/regime", label: "Chế độ" },
    { href: "/attendance", label: "Chấm công" },
    { href: "/allowances", label: "Phụ cấp" },
    { href: "/payroll", label: "Tính lương" },
    { href: "/payslips", label: "Bảng lương" },
    { href: "/audit", label: "Nhật ký" },
    ...(isAdmin
      ? [
          { href: "/admin/users", label: "Người dùng" },
          { href: "/admin/backup", label: "Sao lưu" },
          { href: "/settings", label: "Cài đặt" },
        ]
      : []),
  ];

  return (
    <ToastHost>
    <div className="shell-row">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="app-name">Tính lương &amp; Chấm công</div>
          <div className="app-sub">Quản lý nội bộ</div>
        </div>
        <SidebarNav items={items} />
        <div className="sidebar-foot">
          <div className="user-line">{user.name ?? user.username}</div>
          <div className="user-sub">
            {isAdmin ? "Quản trị" : "Kế toán"}{viewOnly ? " · Chỉ xem" : ""}
          </div>
          <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
            <button type="submit">Đăng xuất</button>
          </form>
        </div>
      </aside>
      <div className="shell-content">{children}</div>
    </div>
    </ToastHost>
  );
}
