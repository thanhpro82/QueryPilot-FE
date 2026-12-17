"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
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

  const sendLabel = sending ? "Đang gửi" : remaining > 0 ? `Gửi (còn ${remaining} giây)` : "Gửi";

  return (
    <form onSubmit={onFormSubmit} className="flex flex-col gap-2">
      <label htmlFor="question" className="sr-only">
        Câu hỏi
      </label>
      {/* Thẻ ô nhập (mockup 09/12): textarea không viền nằm trong thẻ; vòng focus vẽ trên thẻ (focus-within). */}
      <div className="flex flex-col gap-2 rounded-[20px] border border-line bg-surface px-4 pb-3 pt-3.5 shadow-raised transition-shadow duration-150 focus-within:border-focus focus-within:ring-2 focus-within:ring-focus/40 md:pl-5">
        {/* Tự giãn theo nội dung (field-sizing, tối đa ~6 dòng rồi cuộn trong ô), không có góc kéo. */}
        <textarea
          id="question"
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Hỏi số liệu bằng tiếng Việt, ví dụ: Doanh thu quý 3/2025 theo danh mục sản phẩm?"
          aria-describedby="question-hint"
          className="qp-bare max-h-[11.75rem] min-h-12 w-full resize-none overflow-y-auto bg-transparent text-base text-ink outline-none [field-sizing:content] placeholder:text-muted"
        />
        <div className="flex items-center gap-3">
          <p id="question-hint" className="min-w-0 flex-1 text-xs text-muted">
            {hint ?? "Enter để gửi · Shift+Enter để xuống dòng"}
          </p>
          {isMockMode && (
            <button
              type="button"
              onClick={simulate401}
              className="min-h-6 shrink-0 rounded text-xs text-muted underline underline-offset-2 hover:text-ink"
            >
              Giả lập 401
            </button>
          )}
          <button
            type="submit"
            disabled={disabled}
            aria-label={sendLabel}
            title={empty ? "Hãy nhập câu hỏi" : (hint ?? sendLabel)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_6px_16px_rgba(37,99,235,0.35)] transition-colors duration-150 hover:bg-accent-hover disabled:cursor-not-allowed disabled:bg-accent-soft disabled:text-accent-text disabled:shadow-none"
          >
            {sending ? (
              <Spinner label="Đang gửi" />
            ) : remaining > 0 ? (
              <span aria-hidden className="text-xs font-semibold tabular-nums">
                {remaining}s
              </span>
            ) : (
              <ArrowUp aria-hidden className="h-5 w-5" strokeWidth={2.4} />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
