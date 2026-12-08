"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatBytes } from "@/lib/format";
import { getBlockedHint } from "@/lib/turn-ui";
import type { ErrorSnapshot } from "@/types/api";

interface BlockedCardProps {
  snapshot: ErrorSnapshot;
  interactive: boolean;
  /** Chip gợi ý → lượt plan mới cùng conversation_id. */
  onAsk: (question: string) => Promise<boolean>;
}

/**
 * `blocked` (US-15, US-16, US-17; user_journey §6): thẻ đỏ, luôn hiện `error.message`, KHÔNG có nút chạy.
 * - TODO(KT-03): số byte ước tính / giới hạn áp dụng chỉ hiện khi snapshot có `estimated_bytes` / `max_bytes_billed`.
 * - TODO(KT-02): gợi ý theo `error.code` (`getBlockedHint`); không bao giờ gợi ý M12–M14 hay dữ liệu cá nhân.
 * - BE #18: `INVALID_REQUEST` sau 2 vòng hỏi lại → `error.message` (kết luận BE đã hiểu) là nội dung chính, giữ xuống dòng.
 * Không hiện mã lỗi thô (NFR-04).
 */
export function BlockedCard({ snapshot, interactive, onAsk }: BlockedCardProps) {
  const [sendingChip, setSendingChip] = useState<string | null>(null);
  const hint = getBlockedHint(snapshot.error.code);
  const isCost = snapshot.error.code === "COST_LIMIT";

  async function ask(chip: string) {
    setSendingChip(chip);
    try {
      await onAsk(chip);
    } finally {
      setSendingChip(null);
    }
  }

  return (
    <div role="alert" className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
      <p className="whitespace-pre-wrap font-semibold">{snapshot.error.message}</p>
      {isCost && (snapshot.estimated_bytes !== undefined || snapshot.max_bytes_billed !== undefined) && (
        <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-3">
          {snapshot.estimated_bytes !== undefined && (
            <>
              <dt className="text-red-800 dark:text-red-200">Ước tính quét</dt>
              <dd className="font-medium">{formatBytes(snapshot.estimated_bytes)}</dd>
            </>
          )}
          {snapshot.max_bytes_billed !== undefined && (
            <>
              <dt className="text-red-800 dark:text-red-200">Giới hạn áp dụng cho lượt này</dt>
              <dd className="font-medium">{formatBytes(snapshot.max_bytes_billed)}</dd>
            </>
          )}
        </dl>
      )}
      {hint && (
        <div className="flex flex-col gap-2">
          <p>{hint.text}</p>
          {interactive && hint.chips.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Gợi ý hỏi lại">
              {hint.chips.map((chip) => (
                <Button
                  key={chip}
                  size="sm"
                  variant="secondary"
                  disabled={sendingChip !== null}
                  onClick={() => void ask(chip)}
                >
                  {sendingChip === chip ? "Đang gửi…" : chip}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
