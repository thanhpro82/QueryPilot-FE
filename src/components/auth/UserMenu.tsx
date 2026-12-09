"use client";

import { ChevronDown, LogOut, ShieldCheck, User } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Button } from "@/components/ui/Button";
import type { Me } from "@/types/api";

/**
 * Menu người dùng ở thanh trên: avatar chữ cái → bảng gồm email, vai trò, Sáng/Tối/Hệ thống, Đăng xuất.
 * Mẫu disclosure (aria-expanded): Esc hoặc bấm ra ngoài để đóng, focus trở lại nút mở.
 */
export function UserMenu({ me, signingOut, onSignOut }: { me: Me; signingOut: boolean; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const isAdmin = me.role === "admin";
  const roleLabel = isAdmin ? "Quản trị viên" : "Analyst";
  const initial = (me.email.trim()[0] ?? "?").toUpperCase();

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Tài khoản: ${me.email}, vai trò ${roleLabel}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 transition-colors duration-150 hover:bg-surface-2"
      >
        <span
          aria-hidden
          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text"
        >
          {initial}
        </span>
        <span aria-hidden className="hidden text-xs font-medium text-ink lg:inline">
          {roleLabel}
        </span>
        <ChevronDown aria-hidden className={`h-4 w-4 text-muted transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent"
            >
              {initial}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium" title={me.email}>
                {me.email}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                {isAdmin ? (
                  <ShieldCheck aria-hidden className="h-3.5 w-3.5 text-accent-link" />
                ) : (
                  <User aria-hidden className="h-3.5 w-3.5" />
                )}
                Vai trò: {roleLabel}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="text-xs font-semibold text-muted">Giao diện</span>
            <ThemeToggle className="w-full justify-between [&>button]:flex-auto" />
          </div>
          <Button variant="secondary" className="w-full" disabled={signingOut} onClick={onSignOut}>
            <LogOut aria-hidden className="h-4 w-4" />
            Đăng xuất
          </Button>
        </div>
      )}
    </div>
  );
}
