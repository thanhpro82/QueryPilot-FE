"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { FAILED_TITLE } from "@/lib/turn-ui";

/**
 * `failed` (user_journey §2): thẻ xám "Hệ thống gặp lỗi khi xử lý" + nút Hỏi lại.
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
    <div role="alert" className="flex flex-col gap-3 rounded-lg border border-zinc-300 bg-zinc-100 p-4 text-sm dark:border-zinc-700 dark:bg-zinc-900">
      <div>
        <p className="font-semibold text-zinc-900 dark:text-zinc-100">{FAILED_TITLE}</p>
        <p className="text-zinc-600 dark:text-zinc-400">Bạn có thể gửi lại câu hỏi này.</p>
      </div>
      {interactive && (
        <Button variant="secondary" className="w-fit" disabled={retrying} onClick={() => void retry()}>
          {retrying ? (
            <>
              <Spinner label="Đang gửi" /> Đang gửi…
            </>
          ) : (
            "Hỏi lại"
          )}
        </Button>
      )}
    </div>
  );
}
