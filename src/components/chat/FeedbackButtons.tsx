"use client";

import { Spinner } from "@/components/ui/Spinner";
import type { FeedbackRating } from "@/types/api";

interface FeedbackButtonsProps {
  /** KT-09: chỉ có giá trị sau khi POST /feedback trả 204; mở lại từ lịch sử = null. */
  rating: FeedbackRating | null;
  pending: boolean;
  error: string | null;
  onRate: (rating: FeedbackRating) => void;
}

function ThumbIcon({ down, filled }: { down: boolean; filled: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      className={`h-5 w-5 ${down ? "rotate-180" : ""}`}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M6.5 9 9.6 3.2c1.2 0 2 .9 1.8 2.1l-.5 2.9h4.2c1 0 1.7.9 1.5 1.9l-1.1 5.6c-.2.8-.9 1.3-1.7 1.3H6.5Z" />
      <path d="M3 9h3.5v8H3Z" />
    </svg>
  );
}

const OPTIONS: readonly { rating: FeedbackRating; label: string; active: string }[] = [
  { rating: "up", label: "Hữu ích", active: "border-accent bg-accent-soft text-accent-text" },
  { rating: "down", label: "Chưa hữu ích", active: "border-danger bg-danger-soft text-danger" },
];

/**
 * 👍/👎 (US-24): chỉ hiện ở `completed`; đổi được 👍↔👎 (upsert); khóa khi đang gửi; tô màu sau 204.
 * Biểu tượng nét; lựa chọn đã gửi = biểu tượng đặc + aria-pressed (không chỉ dựa vào màu).
 */
export function FeedbackButtons({ rating, pending, error, onRate }: FeedbackButtonsProps) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5" role="group" aria-label="Đánh giá câu trả lời">
        {pending && <Spinner label="Đang gửi đánh giá" />}
        {OPTIONS.map((o) => {
          const selected = rating === o.rating;
          return (
            <button
              key={o.rating}
              type="button"
              aria-label={o.label}
              title={o.label}
              aria-pressed={selected}
              disabled={pending}
              onClick={() => onRate(o.rating)}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-md border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${
                selected ? o.active : "border-line-strong text-muted hover:bg-surface-2 hover:text-ink"
              }`}
            >
              <ThumbIcon down={o.rating === "down"} filled={selected} />
            </button>
          );
        })}
      </div>
      {rating && !pending && !error && <p className="text-xs text-muted">Cảm ơn phản hồi của bạn</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
