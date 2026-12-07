"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { api } from "@/lib/api";
import { MOCK_HTTP_ERRORS, setNextMockError } from "@/lib/api/mock/control";
import { isMockMode } from "@/lib/config";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Gửi câu hỏi; trả true nếu BE đã nhận (khi đó ô nhập được xóa). */
  onSubmit: (question: string) => Promise<boolean>;
  sending: boolean;
  /** Lý do khóa ô nhập (lượt cuối đang chạy / chờ duyệt); null = mở. */
  lockedReason: string | null;
  /** 429: thời điểm (Date.now) được gửi lại. */
  retryAt: number | null;
}

/** Số giây còn phải chờ sau 429 (Retry-After); 0 = gửi được. Cập nhật mỗi giây. */
function useCountdown(retryAt: number | null): number {
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (retryAt === null) {
      const reset = setTimeout(() => setRemaining(0), 0);
      return () => clearTimeout(reset);
    }
    const tick = () => setRemaining(Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [retryAt]);
  return remaining;
}

/**
 * Ô nhập câu hỏi (US-03 AC4: khóa Gửi khi trống). Enter gửi, Shift+Enter xuống dòng.
 * Câu đang gõ do ChatScreen giữ để lưu lại khi phiên hết hạn (US-01 AC3, cơ chế của B2).
 */
export function ChatInput({ value, onChange, onSubmit, sending, lockedReason, retryAt }: ChatInputProps) {
  const remaining = useCountdown(retryAt);
  const empty = value.trim() === "";
  const disabled = empty || sending || lockedReason !== null || remaining > 0;
  const hint = lockedReason ?? (remaining > 0 ? `Bạn có thể gửi lại sau ${remaining} giây.` : null);

  async function submit() {
    if (disabled) return;
    const ok = await onSubmit(value);
    if (ok) onChange("");
  }

  function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    }
  }

  function simulate401() {
    const preset = MOCK_HTTP_ERRORS.find((p) => p.status === 401);
    if (!preset) return;
    setNextMockError(preset);
    api.getMe().catch(() => {
      // 401 đã được lớp auth xử lý (lưu câu đang gõ, đăng xuất, về /login)
    });
  }

  return (
    <form onSubmit={onFormSubmit} className="flex flex-col gap-2">
      <label htmlFor="question" className="sr-only">
        Câu hỏi
      </label>
      <div className="flex items-end gap-2">
        <textarea
          id="question"
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Hỏi số liệu bằng tiếng Việt, ví dụ: Doanh thu quý 3/2025 theo danh mục sản phẩm?"
          aria-describedby={hint ? "question-hint" : undefined}
          className="min-h-[3rem] flex-1 resize-y rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <Button type="submit" disabled={disabled} title={empty ? "Hãy nhập câu hỏi" : (hint ?? undefined)}>
          {sending ? (
            <>
              <Spinner label="Đang gửi" /> Đang gửi…
            </>
          ) : remaining > 0 ? (
            `Gửi (${remaining}s)`
          ) : (
            "Gửi"
          )}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id="question-hint" className="text-xs text-zinc-500 dark:text-zinc-400">
          {hint ?? "Enter để gửi · Shift+Enter để xuống dòng"}
        </p>
        {isMockMode && (
          <Button size="sm" variant="ghost" onClick={simulate401}>
            Giả lập 401 (thử US-01 AC3)
          </Button>
        )}
      </div>
    </form>
  );
}
