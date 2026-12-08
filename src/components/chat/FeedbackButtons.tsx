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

const OPTIONS: readonly { rating: FeedbackRating; icon: string; label: string; active: string }[] = [
  { rating: "up", icon: "👍", label: "Câu trả lời hữu ích", active: "border-green-500 bg-green-50 dark:bg-green-950" },
  { rating: "down", icon: "👎", label: "Câu trả lời chưa đúng", active: "border-red-500 bg-red-50 dark:bg-red-950" },
];

/** 👍/👎 (US-24): chỉ hiện ở `completed`; đổi được 👍↔👎 (upsert); khóa khi đang gửi; tô màu sau 204. */
export function FeedbackButtons({ rating, pending, error, onRate }: FeedbackButtonsProps) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1" role="group" aria-label="Đánh giá câu trả lời">
        {pending && <Spinner label="Đang gửi đánh giá" />}
        {OPTIONS.map((o) => (
          <button
            key={o.rating}
            type="button"
            aria-label={o.label}
            title={o.label}
            aria-pressed={rating === o.rating}
            disabled={pending}
            onClick={() => onRate(o.rating)}
            className={`h-8 w-9 rounded-md border text-base transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              rating === o.rating
                ? o.active
                : "border-zinc-200 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
            }`}
          >
            {o.icon}
          </button>
        ))}
      </div>
      {rating && !pending && !error && (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">Cảm ơn phản hồi của bạn</p>
      )}
      {error && <p className="text-xs text-red-700 dark:text-red-300">{error}</p>}
    </div>
  );
}
