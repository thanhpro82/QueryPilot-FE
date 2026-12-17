import type { ReactNode } from "react";

/**
 * Thẻ con trong câu trả lời (Biểu đồ · Bảng dữ liệu · …): thanh tiêu đề có biểu tượng + phần nội dung.
 * `bare`: nội dung tự có khung (bảng, thẻ SQL) → không thêm lề trong.
 */
export function AnswerSection({
  id,
  title,
  icon,
  aside,
  bare = false,
  children,
}: {
  id: string;
  title: ReactNode;
  icon?: ReactNode;
  aside?: ReactNode;
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={id} className="flex items-center gap-2 text-sm font-semibold text-ink">
          {icon && <span className="text-muted">{icon}</span>}
          {title}
        </h3>
        {aside}
      </div>
      {bare ? children : <div className="rounded-lg border border-line bg-surface p-4">{children}</div>}
    </section>
  );
}
