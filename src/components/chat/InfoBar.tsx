import type { ReactNode } from "react";
import { formatBytes } from "@/lib/format";

interface InfoBarProps {
  version: number;
  estimatedBytes: number;
  feedback: ReactNode;
}

/**
 * Dòng meta cuối câu trả lời (US-10 AC2, AC3): dung lượng quét ước tính (chỉ hiện 1 lần trong câu trả lời),
 * phiên bản SQL, 👍/👎. "Tổng thời gian của lượt hỏi" nằm ở đầu câu trả lời cạnh badge trạng thái.
 */
export function InfoBar({ version, estimatedBytes, feedback }: InfoBarProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-t border-line pt-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <li>Ước tính quét: {formatBytes(estimatedBytes)}</li>
        <li>Phiên bản SQL: {version}</li>
      </ul>
      {feedback}
    </div>
  );
}
