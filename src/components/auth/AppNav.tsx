"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { LowStockBell } from "./LowStockBell";
import { UserMenu } from "./UserMenu";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/auth-context";
import { isMockMode } from "@/lib/config";
import type { Me } from "@/types/api";

interface NavItem {
  href: string;
  label: string;
}

const ANALYST_ITEMS: readonly NavItem[] = [{ href: "/chat", label: "Hỏi đáp" }];

/** Mục "Quản trị" (US-02 AC1, AC3): chỉ hiện khi role = admin theo /auth/me. */
const ADMIN_ITEMS: readonly NavItem[] = [
  { href: "/admin/logs", label: "Nhật ký" },
  { href: "/admin/schema", label: "Schema" },
  { href: "/admin/settings", label: "Cấu hình" },
  { href: "/admin/users", label: "Tài khoản" },
  { href: "/admin/few-shot", label: "Duyệt mẫu AI" },
];

const DEV_ITEMS: readonly NavItem[] = [{ href: "/dev/mocks", label: "Bộ mock (dev)" }];

/**
 * Mục đang chọn (mockup 09/12): viên thuốc nền màu nhấn đặc + chữ trắng đậm, aria-current="page".
 * Khác mục thường cả về nền lẫn độ đậm chữ (không chỉ dựa vào màu).
 */
function NavLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-sm transition-colors duration-150 ${
        active
          ? "bg-accent font-semibold text-on-accent shadow-[0_4px_12px_rgba(37,99,235,0.25)]"
          : "font-medium text-ink hover:bg-surface-2"
      }`}
    >
      {item.label}
    </Link>
  );
}

function RoleIcon({ admin }: { admin: boolean }) {
  return admin ? (
    <svg viewBox="0 0 12 12" aria-hidden className="h-3 w-3 shrink-0 text-accent-link" fill="currentColor">
      <path d="M6 .8 10.5 2.6v3.1c0 2.7-1.9 4.8-4.5 5.5C3.4 10.5 1.5 8.4 1.5 5.7V2.6Z" />
    </svg>
  ) : (
    <svg viewBox="0 0 12 12" aria-hidden className="h-3 w-3 shrink-0 text-muted" fill="currentColor">
      <circle cx="6" cy="3.6" r="2.3" />
      <path d="M1.8 11c.3-2.4 2-3.8 4.2-3.8s3.9 1.4 4.2 3.8Z" />
    </svg>
  );
}

function RoleBadge({ admin }: { admin: boolean }) {
  return (
    <Badge tone={admin ? "info" : "neutral"} icon={<RoleIcon admin={admin} />}>
      <span className="sr-only">Vai trò: </span>
      {admin ? "Quản trị viên" : "Analyst"}
    </Badge>
  );
}

function Wordmark() {
  return (
    <Link href="/chat" className="flex shrink-0 items-center gap-2.5 rounded-md text-lg font-bold tracking-tight">
      <span
        aria-hidden
        className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#2563eb] to-[#4f46e5] shadow-[0_4px_12px_rgba(37,99,235,0.3)]"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
          <path d="M7 17V12M12 17V8M17 17v-4" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </span>
      QueryPilot
    </Link>
  );
}

export function AppNav({ me }: { me: Me }) {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const close = () => setOpen(false);
  const isAdmin = me.role === "admin";

  const handleSignOut = () => {
    setSigningOut(true);
    void signOut();
  };

  const links = (
    <>
      {ANALYST_ITEMS.map((item) => (
        <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={close} />
      ))}
      {isAdmin && (
        <div
          role="group"
          // Không hiện chữ "Quản trị" (dễ bị nhầm là nút); trình đọc màn hình vẫn đọc tên nhóm qua aria-label.
          aria-label="Quản trị"
          className="flex flex-col gap-1 md:flex-row md:items-center md:gap-1.5 md:border-l md:border-line md:pl-3"
        >
          {ADMIN_ITEMS.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={close} />
          ))}
        </div>
      )}
      {isMockMode && (
        <div className="flex flex-col md:flex-row md:border-l md:border-line md:pl-3">
          {DEV_ITEMS.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={close} />
          ))}
        </div>
      )}
    </>
  );

  return (
    <header className="relative z-30 shrink-0 border-b border-line bg-surface">
      {/* Cùng lề px-4 / md:px-6 với sidebar và nội dung bên dưới (không dùng max-w riêng cho thanh điều hướng). */}
      <div className="flex min-h-16 w-full items-center gap-4 px-4 md:px-6">
        <Wordmark />
        <nav aria-label="Điều hướng chính" className="hidden min-w-0 flex-1 items-center gap-1.5 md:ml-4 md:flex">
          {links}
        </nav>
        <div className="ml-auto hidden shrink-0 items-center gap-2 md:flex">
          <LowStockBell />
          <UserMenu me={me} signingOut={signingOut} onSignOut={handleSignOut} />
        </div>
        <div className="ml-auto flex items-center gap-2 md:hidden">
          <LowStockBell />
          <Button
            size="sm"
            variant="secondary"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Đóng" : "Menu"}
          </Button>
        </div>
      </div>
      {open && (
        <div
          id="mobile-nav"
          className="absolute inset-x-0 top-full flex max-h-[80dvh] flex-col gap-1 overflow-y-auto border-y border-line bg-surface px-4 py-3 shadow-lg md:hidden"
        >
          <nav aria-label="Điều hướng chính (di động)" className="flex flex-col gap-1">
            {links}
          </nav>
          <div className="mt-2 flex flex-col gap-3 border-t border-line pt-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 truncate text-sm">{me.email}</span>
              <RoleBadge admin={isAdmin} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ThemeToggle />
              <Button size="sm" variant="secondary" className="ml-auto" disabled={signingOut} onClick={handleSignOut}>
                Đăng xuất
              </Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
