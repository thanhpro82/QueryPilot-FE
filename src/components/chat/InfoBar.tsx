import type { ReactNode } from "react";
import { formatBytes, formatDuration } from "@/lib/format";
import { TURN_DURATION_LABEL } from "@/lib/turn-ui";
import { SqlPreview } from "./SqlPreview";

interface InfoBarProps {
  sql: string;
  version: number;
  estimatedBytes: number;
  /** null: lượt mở lại từ lịch sử → không hiện thời gian (TODO(KT-08)). */
  durationMs: number | null;
  feedback: ReactNode;
}

/** Thanh thông tin (US-10 AC2, AC3): dung lượng quét ước tính, "Tổng thời gian của lượt hỏi", Xem SQL, 👍/👎. */
export function InfoBar({ sql, version, estimatedBytes, durationMs, feedback }: InfoBarProps) {
  return (
    <div className="flex flex-col gap-2 border-t border-zinc-200 pt-2 dark:border-zinc-800">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
          <li>Ước tính quét: {formatBytes(estimatedBytes)}</li>
          {durationMs !== null && (
            <li>
              {TURN_DURATION_LABEL}: {formatDuration(durationMs)}
            </li>
          )}
        </ul>
        {feedback}
      </div>
      <SqlPreview sql={sql} estimatedBytes={estimatedBytes} version={version} />
    </div>
  );
}
