"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { FAILED_TITLE } from "@/lib/turn-ui";
import { StatePanel } from "./StatePanel";

/**
 * `failed` (user_journey §2): biểu tượng cảnh báo + "Hệ thống gặp lỗi khi xử lý" + nút Hỏi lại.
 * Hỏi lại = gửi lại đúng câu hỏi của lượt, cùng conversation_id. Không có nút chạy. Không hiện mã lỗi (NFR-04).
 */
export function FailedCard({ interactive, onRetry }: { interactive: boolean; onRetry: () => Promise<boolean> }) {
  const [retrying, setRetrying] = useState(false);

  async function retry() {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  }

  return (
    <StatePanel
      role="alert"
      tone="danger"
      icon={<TriangleAlert className="h-5 w-5" />}
      title={FAILED_TITLE}
      tryContent={
        <>
          <p>Gửi lại câu hỏi này. Nếu vẫn lỗi, hãy thử lại sau ít phút.</p>
          {interactive && (
            <Button variant="secondary" className="w-fit" disabled={retrying} onClick={() => void retry()}>
              {retrying ? (
                <>
                  <Spinner label="Đang gửi" /> Đang gửi…
                </>
              ) : (
                <>
                  <RotateCcw aria-hidden className="h-4 w-4" /> Hỏi lại
                </>
              )}
            </Button>
          )}
        </>
      }
    >
      <p className="text-muted">Dịch vụ không hoàn tất được lượt hỏi này. Dữ liệu của bạn không bị thay đổi.</p>
    </StatePanel>
  );
}
