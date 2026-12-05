"use client";
/* GÓI THEME MẪU 2 (QC sở hữu) — menu sidebar: client component CHỈ để đánh
   dấu mục đang mở (aria-current) cho theme; không chứa logic nghiệp vụ.
   Đặt tại: src/features/shell/sidebar-nav.tsx (hoặc cạnh layout). */
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

export default function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const isCurrent = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
  return (
    <nav className="sidebar-nav" aria-label="Điều hướng chính">
      {items.map((it) => (
        <Link key={it.href} href={it.href} aria-current={isCurrent(it.href) ? "page" : undefined}>
          {it.label}
        </Link>
      ))}
    </nav>
  );
}
