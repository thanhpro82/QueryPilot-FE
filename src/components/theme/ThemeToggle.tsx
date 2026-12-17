"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { setPreference, type ThemePreference } from "./theme-store";
import { useThemePreference } from "./useResolvedTheme";

const OPTIONS: readonly { value: ThemePreference; label: string; icon: ReactNode }[] = [
  {
    value: "light",
    label: "Sáng",
    icon: (
      <svg viewBox="0 0 20 20" aria-hidden className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <circle cx="10" cy="10" r="3.5" />
        <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    value: "dark",
    label: "Tối",
    icon: (
      <svg viewBox="0 0 20 20" aria-hidden className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <path d="M16 12.5A6.5 6.5 0 0 1 7.5 4a6.5 6.5 0 1 0 8.5 8.5Z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    value: "system",
    label: "Theo hệ thống",
    icon: (
      <svg viewBox="0 0 20 20" aria-hidden className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7">
        <rect x="2.5" y="3.5" width="15" height="10" rx="1.5" />
        <path d="M7 17h6M10 13.5V17" strokeLinecap="round" />
      </svg>
    ),
  },
];

/**
 * Nút chọn giao diện Sáng / Tối / Theo hệ thống (nhóm radio, dùng được bằng phím mũi tên).
 * compact = chỉ biểu tượng (AppNav máy tính; tên đầy đủ vẫn có cho trình đọc màn hình và tooltip).
 */
export function ThemeToggle({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  const pref = useThemePreference();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = OPTIONS.findIndex((o) => o.value === pref);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % OPTIONS.length;
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + OPTIONS.length) % OPTIONS.length;
    if (next < 0) return;
    e.preventDefault();
    setPreference(OPTIONS[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Giao diện"
      onKeyDown={onKeyDown}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-line bg-surface-2 p-0.5 ${className}`}
    >
      {OPTIONS.map((o, idx) => {
        const checked = pref === o.value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={compact ? o.label : undefined}
            title={o.label}
            tabIndex={checked ? 0 : -1}
            onClick={() => setPreference(o.value)}
            className={`inline-flex h-10 min-w-10 items-center whitespace-nowrap justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors duration-150 ${
              checked
                ? "bg-surface text-accent-text shadow-[0_0_0_1px_var(--line-strong)]"
                : "text-muted hover:bg-surface hover:text-ink"
            }`}
          >
            {o.icon}
            {!compact && <span>{o.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
