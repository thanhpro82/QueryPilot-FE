import type { ReactNode } from "react";

/** Một phần của khung câu trả lời có tiêu đề nhỏ (Nhận định · Biểu đồ · Bảng dữ liệu · Câu lệnh SQL). */
export function AnswerSection({ title, children, id }: { title: ReactNode; children: ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <h3 id={id} className="text-sm font-semibold text-muted">
        {title}
      </h3>
      {children}
    </section>
  );
}
