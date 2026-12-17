"use client";

import { Check, ChevronDown, LogOut, Pencil, ShieldCheck, User, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { isApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth/auth-context";
import type { Me } from "@/types/api";

/** Nếu tài khoản chưa đặt tên hiển thị, suy ra tên gọn từ phần trước @ của email. */
function fallbackNameFromEmail(email: string): string {
  const local = email.split("@")[0]?.trim() ?? "";
  if (!local) return "Người dùng";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Menu người dùng ở thanh trên: avatar chữ cái + tên hiển thị → bảng gồm Tên (có thể sửa),
 * Email ở dưới, badge Vai trò, Sáng/Tối/Hệ thống, Đăng xuất.
 */
export function UserMenu({ me, signingOut, onSignOut }: { me: Me; signingOut: boolean; onSignOut: () => void }) {
  const { updateDisplayName } = useAuth();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const isAdmin = me.role === "admin";
  const roleLabel = isAdmin ? "Quản trị viên" : "Analyst";
  const displayName = me.display_name?.trim() || fallbackNameFromEmail(me.email);
  const initials = getInitials(displayName);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditing(false);
        setSaveError(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (editing) {
          setEditing(false);
          setSaveError(null);
          return;
        }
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
  }, [open, editing]);

  function startEdit() {
    setDraftName(displayName);
    setSaveError(null);
    setEditing(true);
  }

  async function submitName(e: FormEvent) {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (!cleaned) {
      setSaveError("Vui lòng nhập tên hiển thị.");
      return;
    }
    if (cleaned.length > 80) {
      setSaveError("Tên hiển thị tối đa 80 ký tự.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await updateDisplayName(cleaned);
      setEditing(false);
    } catch (err) {
      setSaveError(isApiError(err) ? err.message : "Chưa thể lưu tên hiển thị, vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Tài khoản: ${displayName} (${me.email}), vai trò ${roleLabel}`}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-10 max-w-[220px] items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 transition-colors duration-150 hover:bg-surface-2"
      >
        <span
          aria-hidden
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text"
        >
          {initials}
        </span>
        <span aria-hidden className="hidden truncate text-xs font-semibold text-ink lg:inline">
          {displayName}
        </span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563eb] to-[#4f46e5] text-sm font-bold text-white shadow-sm"
            >
              {initials}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              {editing ? (
                <form onSubmit={(e) => void submitName(e)} className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      maxLength={80}
                      autoFocus
                      aria-label="Tên hiển thị"
                      placeholder="Nhập họ và tên…"
                      className="h-8 min-w-0 flex-1 rounded-md border border-line bg-surface-2 px-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={saving}
                      aria-label="Lưu tên hiển thị"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-on-accent hover:opacity-90 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      aria-label="Hủy sửa tên"
                      onClick={() => {
                        setEditing(false);
                        setSaveError(null);
                      }}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-muted hover:bg-surface-2"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  {saveError && <p className="text-xs text-danger">{saveError}</p>}
                </form>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-base font-semibold leading-tight text-ink" title={displayName}>
                    {displayName}
                  </span>
                  <button
                    type="button"
                    onClick={startEdit}
                    aria-label="Đổi tên hiển thị"
                    title="Đổi tên hiển thị"
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <span className="truncate text-xs text-muted" title={me.email}>
                {me.email}
              </span>
              <div className="pt-1">
                <Badge
                  tone={isAdmin ? "info" : "neutral"}
                  icon={
                    isAdmin ? (
                      <ShieldCheck aria-hidden className="h-3.5 w-3.5 text-accent-link" />
                    ) : (
                      <User aria-hidden className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {roleLabel}
                </Badge>
              </div>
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
