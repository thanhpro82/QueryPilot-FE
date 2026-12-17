import type { ReactNode } from "react";

/**
 * Dòng cuối câu trả lời: hỏi đánh giá + 👍/👎 (US-24).
 * Dung lượng quét, phiên bản SQL, thời gian, số dòng đã nằm ở đầu thẻ (TurnView) và thẻ SQL — không lặp ở đây.
 */
export function InfoBar({ feedback }: { feedback: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
      <p className="text-xs text-muted">Câu trả lời này có hữu ích không?</p>
      {feedback}
    </div>
  );
}
