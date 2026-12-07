"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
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
];

const DEV_ITEMS: readonly NavItem[] = [{ href: "/dev/mocks", label: "Bộ mock (dev)" }];

function NavLink({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`rounded-md px-3 py-2 text-sm font-medium ${
        active
          ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200"
          : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
      }`}
    >
      {item.label}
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

  const links = (
    <>
      {ANALYST_ITEMS.map((item) => (
        <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={close} />
      ))}
      {me.role === "admin" && (
        <div className="flex flex-col gap-1 md:flex-row md:items-center md:gap-1 md:border-l md:border-zinc-200 md:pl-2 dark:md:border-zinc-800">
          <span className="px-3 pt-2 text-xs font-semibold uppercase text-zinc-500 md:pt-0">Quản trị</span>
          {ADMIN_ITEMS.map((item) => (
            <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={close} />
          ))}
        </div>
      )}
      {isMockMode &&
        DEV_ITEMS.map((item) => <NavLink key={item.href} item={item} active={isActive(item.href)} onClick={close} />)}
    </>
  );

  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
        <Link href="/chat" className="font-semibold">
          QueryPilot
        </Link>
        <nav aria-label="Điều hướng chính" className="hidden flex-1 items-center gap-1 md:flex">
          {links}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <span className="max-w-48 truncate text-sm text-zinc-600 dark:text-zinc-400" title={me.email}>
            {me.email}
          </span>
          <Badge tone={me.role === "admin" ? "info" : "neutral"}>{me.role === "admin" ? "Quản trị viên" : "Analyst"}</Badge>
          <Button
            size="sm"
            variant="secondary"
            disabled={signingOut}
            onClick={() => {
              setSigningOut(true);
              void signOut();
            }}
          >
            Đăng xuất
          </Button>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Đóng" : "Menu"}
        </Button>
      </div>
      {open && (
        <div id="mobile-nav" className="flex flex-col gap-1 border-t border-zinc-200 px-4 py-3 md:hidden dark:border-zinc-800">
          <nav aria-label="Điều hướng chính (di động)" className="flex flex-col gap-1">
            {links}
          </nav>
          <div className="mt-2 flex items-center gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <span className="truncate text-sm">{me.email}</span>
            <Badge tone={me.role === "admin" ? "info" : "neutral"}>{me.role === "admin" ? "Quản trị viên" : "Analyst"}</Badge>
            <Button
              size="sm"
              variant="secondary"
              className="ml-auto"
              disabled={signingOut}
              onClick={() => {
                setSigningOut(true);
                void signOut();
              }}
            >
              Đăng xuất
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
