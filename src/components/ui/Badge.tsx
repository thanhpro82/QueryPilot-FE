import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

/**
 * Một kiểu badge cho cả app: chữ nhật bo 4px, viền trái 3px, biểu tượng hình dạng riêng theo nhóm + chữ.
 * Màu KHÔNG là kênh duy nhất (WCAG 1.4.1): info = chấm tròn, success = dấu tích, warning = hình thoi,
 * danger = dấu chéo, neutral = gạch ngang. Chữ dùng màu ink để luôn đạt tương phản ≥ 4.5:1.
 */
const TONES: Record<BadgeTone, string> = {
  neutral: "border-line-strong bg-surface-2",
  info: "border-accent bg-accent-soft",
  success: "border-success bg-success-soft",
  warning: "border-warning bg-warning-soft",
  danger: "border-danger bg-danger-soft",
};

const ICON_COLOR: Record<BadgeTone, string> = {
  neutral: "text-muted",
  info: "text-accent-link",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export function ToneIcon({ tone, className = "" }: { tone: BadgeTone; className?: string }) {
  const cls = `h-3 w-3 shrink-0 ${ICON_COLOR[tone]} ${className}`;
  switch (tone) {
    case "info":
      return (
        <svg viewBox="0 0 12 12" aria-hidden className={cls}>
          <circle cx="6" cy="6" r="3.5" fill="currentColor" />
        </svg>
      );
    case "success":
      return (
        <svg viewBox="0 0 12 12" aria-hidden className={cls} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2.5 6.5l2.3 2.2L9.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "warning":
      return (
        <svg viewBox="0 0 12 12" aria-hidden className={cls}>
          <path d="M6 1.5 10.5 6 6 10.5 1.5 6Z" fill="currentColor" />
        </svg>
      );
    case "danger":
      return (
        <svg viewBox="0 0 12 12" aria-hidden className={cls} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 3l6 6M9 3 3 9" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 12 12" aria-hidden className={cls} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2.5 6h7" strokeLinecap="round" />
        </svg>
      );
  }
}

export function Badge({ tone = "neutral", icon, children }: { tone?: BadgeTone; icon?: ReactNode; children: ReactNode }) {
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded border-l-[3px] px-2 py-0.5 text-xs font-medium text-ink ${TONES[tone]}`}
    >
      {icon ?? <ToneIcon tone={tone} />}
      {children}
    </span>
  );
}
