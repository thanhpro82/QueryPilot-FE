import type { ReactNode } from "react";
import { ToneIcon } from "./Badge";

type Tone = "info" | "warning" | "danger" | "success";

/** Banner thông báo: viền trái 4px theo tông + biểu tượng hình dạng riêng, chữ màu ink (tương phản ≥ 4.5:1 ở cả hai chế độ). */
const TONES: Record<Tone, string> = {
  info: "border-accent bg-accent-soft",
  warning: "border-warning bg-warning-soft",
  danger: "border-danger bg-danger-soft",
  success: "border-success bg-success-soft",
};

export function Alert({ tone = "info", title, children }: { tone?: Tone; title?: string; children?: ReactNode }) {
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex gap-3 rounded-md border border-l-4 border-y-transparent border-r-transparent px-4 py-3 text-sm text-ink ${TONES[tone]}`}
    >
      <ToneIcon tone={tone} className="mt-[7px]" />
      <div className="min-w-0 flex-1 break-words">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  );
}
