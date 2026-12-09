import type { ReactNode } from "react";

type Tone = "info" | "warning" | "danger";

const ICON_TILE: Record<Tone, string> = {
  info: "bg-accent-soft text-accent-link",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
};

/**
 * Khung chung cho thẻ hỏi lại / bị chặn / lỗi: ô biểu tượng + tiêu đề ngắn + lý do + mục "Bạn có thể thử".
 * Màu chỉ ở ô biểu tượng (không nền đỏ chói); nghĩa nằm ở tiêu đề và badge trạng thái.
 */
export function StatePanel({
  icon,
  tone,
  title,
  children,
  tryTitle = "Bạn có thể thử",
  tryContent,
  role,
}: {
  icon: ReactNode;
  tone: Tone;
  title: string;
  children?: ReactNode;
  tryTitle?: string;
  tryContent?: ReactNode;
  role?: "alert";
}) {
  return (
    <div role={role} className="flex gap-4 text-sm text-ink">
      <span aria-hidden className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${ICON_TILE[tone]}`}>
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold">{title}</p>
          {children}
        </div>
        {tryContent && (
          <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-2 px-4 py-3">
            <p className="text-xs font-semibold text-muted">{tryTitle}</p>
            {tryContent}
          </div>
        )}
      </div>
    </div>
  );
}
