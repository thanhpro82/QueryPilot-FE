"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";

/**
 * "Xem SQL" thu gọn (US-10 AC2). Dùng ở `ready` và `completed`.
 * Dung lượng quét ước tính KHÔNG lặp ở đây: `ready` đã có trong câu trạng thái, `completed` có ở dòng meta cuối
 * câu trả lời (InfoBar). Khung SQL tự xuống dòng (pre-wrap), không cuộn ngang/dọc riêng.
 */
export function SqlPreview({ sql }: { sql: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Button
        size="sm"
        variant="secondary"
        className="w-fit"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          className={`h-4 w-4 transition-transform duration-150 ${open ? "rotate-90" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {open ? "Ẩn SQL" : "Xem SQL"}
      </Button>
      {open && (
        <pre
          id={id}
          className="whitespace-pre-wrap break-words rounded-md border border-line bg-surface-2 p-4 font-mono text-[0.9375rem] leading-6 text-ink"
        >
          <code>{sql}</code>
        </pre>
      )}
    </div>
  );
}
