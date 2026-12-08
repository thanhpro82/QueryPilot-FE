"use client";

import { EMPTY_RESULT_TEXT } from "@/lib/turn-ui";
import type { CompletedSnapshot, FeedbackRating } from "@/types/api";
import { FeedbackButtons } from "./FeedbackButtons";
import { InfoBar } from "./InfoBar";
import { ResultChart, shouldDrawChart } from "./ResultChart";
import { ResultTable } from "./ResultTable";

interface ResultViewProps {
  snapshot: CompletedSnapshot;
  durationMs: number | null;
  rating: FeedbackRating | null;
  feedbackPending: boolean;
  feedbackError: string | null;
  onFeedback: (rating: FeedbackRating) => void;
}

/**
 * Kết quả `completed` (user_journey §3, US-07 → US-10): Diễn giải → Biểu đồ → Bảng → Thanh thông tin.
 * Không vẽ biểu đồ khi chart_spec null, 1 dòng hoặc rỗng (US-08 AC3). Rỗng → "Không có dữ liệu cho kỳ đã chọn".
 */
export function ResultView({ snapshot, durationMs, rating, feedbackPending, feedbackError, onFeedback }: ResultViewProps) {
  const { result } = snapshot;
  const empty = result.rows.length === 0;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
      {result.insight && <p className="whitespace-pre-wrap text-sm leading-relaxed">{result.insight}</p>}
      {empty ? (
        <p className="rounded-md bg-zinc-50 px-3 py-4 text-center text-sm text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          {EMPTY_RESULT_TEXT}
        </p>
      ) : (
        <>
          {shouldDrawChart(result) && <ResultChart result={result} />}
          <ResultTable result={result} />
        </>
      )}
      <InfoBar
        sql={snapshot.sql}
        version={snapshot.version}
        estimatedBytes={snapshot.estimated_bytes}
        durationMs={durationMs}
        feedback={<FeedbackButtons rating={rating} pending={feedbackPending} error={feedbackError} onRate={onFeedback} />}
      />
    </div>
  );
}
