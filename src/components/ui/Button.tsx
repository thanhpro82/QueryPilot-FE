import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

/**
 * Một kiểu nút cho cả app (Nielsen: nhất quán; chống thao tác nhầm):
 * - primary: nền màu nhấn đặc — hành động chính (Gửi, Chạy, Duyệt).
 * - secondary: viền rõ, nền bề mặt — hành động phụ.
 * - danger: viền + chữ đỏ, chỉ tô đỏ khi rê/nhấn → khác hẳn nút chính cả về hình lẫn màu (Hủy ≠ Duyệt).
 * - ghost: không viền, cho thao tác nhẹ trong thanh công cụ.
 * Disabled: nút chính giữ sắc màu nhấn (nền nhấn nhạt, chữ nhấn đậm); nút phụ/nguy hiểm viền đứt, chữ phụ.
 * Vẫn đọc được, không trông như nút hỏng.
 */
const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-on-accent hover:bg-accent-hover disabled:bg-accent-soft disabled:text-accent-text",
  secondary:
    "border border-line-strong bg-surface text-ink hover:bg-surface-2 disabled:border-dashed disabled:bg-surface-2 disabled:text-muted",
  danger:
    "border border-danger bg-surface text-danger hover:bg-danger hover:text-surface disabled:border-dashed disabled:border-line-strong disabled:bg-surface-2 disabled:text-muted",
  ghost: "text-ink hover:bg-surface-2 disabled:text-muted",
};

/** Vùng bấm: md 44px, sm 40px (góp ý mentor ≥ 40px). */
const SIZES: Record<Size, string> = {
  sm: "min-h-10 px-3 text-sm",
  md: "min-h-11 px-4 text-sm",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({ variant = "primary", size = "md", className = "", type = "button", ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors duration-150 disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    />
  );
}
