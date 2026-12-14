"use client";

import { CircleHelp, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatBytes } from "@/lib/format";
import { getBlockedHint } from "@/lib/turn-ui";
import type { ErrorCode, ErrorSnapshot } from "@/types/api";
import { StatePanel } from "./StatePanel";

interface BlockedCardProps {
  snapshot: ErrorSnapshot;
  interactive: boolean;
  /** Chip gợi ý → lượt plan mới cùng conversation_id. */
  onAsk: (question: string) => Promise<boolean>;
}

/** Tiêu đề ngắn theo mã lỗi (chỉ trình bày; nội dung chính vẫn là `error.message` của BE). */
function blockedTitle(code: ErrorCode): string {
  switch (code) {
    case "COST_LIMIT":
      return "Truy vấn vượt ngưỡng dung lượng quét";
    case "ACCESS_DENIED":
      // BE PR #39: ACCESS_DENIED gồm lệnh ghi, dữ liệu nhạy cảm, dữ liệu Admin tắt, ngoài phạm vi… → tiêu đề
      // trung tính; lý do cụ thể nằm trong `error.message`.
      return "Câu hỏi bị chặn";
    case "INVALID_REQUEST":
      // FE #17 (E2E-40): mã này gồm cả câu ngoài phạm vi dữ liệu ("Thời tiết Hà Nội") lẫn câu vẫn mơ hồ sau
      // 2 vòng hỏi lại (BE #18) → tiêu đề trung tính; lý do cụ thể nằm trong `error.message`.
      return "Chưa trả lời được câu hỏi này";
    default:
      return "Câu hỏi bị chặn";
  }
}

/**
 * `blocked` (US-15, US-16, US-17; user_journey §6): biểu tượng khiên + tiêu đề ngắn + `error.message` (luôn hiện)
 * + mục "Bạn có thể thử". KHÔNG có nút chạy.
 * - TODO(KT-03): số byte ước tính / giới hạn áp dụng chỉ hiện khi snapshot có `estimated_bytes` / `max_bytes_billed`.
 * - TODO(KT-02): gợi ý theo `error.code` (`getBlockedHint`); không bao giờ gợi ý M12–M14 hay dữ liệu cá nhân.
 * - BE #18: `INVALID_REQUEST` sau 2 vòng hỏi lại → `error.message` (kết luận BE đã hiểu) là nội dung chính, giữ xuống dòng.
 * Không hiện mã lỗi thô (NFR-04).
 */
export function BlockedCard({ snapshot, interactive, onAsk }: BlockedCardProps) {
  const [sendingChip, setSendingChip] = useState<string | null>(null);
  const hint = getBlockedHint(snapshot.error.code);
  const showChips = interactive && hint !== null && hint.chips.length > 0;
  const isCost = snapshot.error.code === "COST_LIMIT";
  // Câu ngoài phạm vi / chưa rõ không phải vi phạm an toàn → biểu tượng hỏi, tông cảnh báo thay cho khiên đỏ.
  const isInvalid = snapshot.error.code === "INVALID_REQUEST";

  async function ask(chip: string) {
    setSendingChip(chip);
    try {
      await onAsk(chip);
    } finally {
      setSendingChip(null);
    }
  }

  return (
    <StatePanel
      role="alert"
      tone={isInvalid ? "warning" : "danger"}
      icon={isInvalid ? <CircleHelp className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
      title={blockedTitle(snapshot.error.code)}
      tryContent={
        hint && (hint.text || showChips) ? (
          <>
            {hint.text && <p>{hint.text}</p>}
            {showChips && (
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
          </>
        ) : undefined
      }
    >
      <p className="max-w-[70ch] whitespace-pre-wrap break-words">{snapshot.error.message}</p>
      {isCost && (snapshot.estimated_bytes !== undefined || snapshot.max_bytes_billed !== undefined) && (
        <dl className="mt-1 grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-3">
          {snapshot.estimated_bytes !== undefined && (
            <>
              <dt className="text-muted">Ước tính quét</dt>
              <dd className="font-medium">{formatBytes(snapshot.estimated_bytes)}</dd>
            </>
          )}
          {snapshot.max_bytes_billed !== undefined && (
            <>
              <dt className="text-muted">Giới hạn áp dụng cho lượt này</dt>
              <dd className="font-medium">{formatBytes(snapshot.max_bytes_billed)}</dd>
            </>
          )}
        </dl>
      )}
    </StatePanel>
  );
}
