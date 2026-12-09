"use client";

import { useId } from "react";
import { EMPTY_RESULT_TEXT } from "@/lib/turn-ui";
import type { CompletedSnapshot, FeedbackRating } from "@/types/api";
import { AnswerSection } from "./AnswerSection";
import { FeedbackButtons } from "./FeedbackButtons";
import { InfoBar } from "./InfoBar";
import { ResultChart, shouldDrawChart } from "./ResultChart";
import { ResultTable } from "./ResultTable";
import { SqlPreview } from "./SqlPreview";

interface ResultViewProps {
  snapshot: CompletedSnapshot;
  rating: FeedbackRating | null;
  feedbackPending: boolean;
  feedbackError: string | null;
  onFeedback: (rating: FeedbackRating) => void;
}

/**
 * Kết quả `completed` (user_journey §3, US-07 → US-10): Nhận định → Biểu đồ → Bảng dữ liệu → Câu lệnh SQL → dòng meta.
 * Không vẽ biểu đồ khi chart_spec null, 1 dòng hoặc rỗng (US-08 AC3). Rỗng → "Không có dữ liệu cho kỳ đã chọn".
 * Badge trạng thái + thời gian nằm ở đầu câu trả lời (TurnView).
 */
export function ResultView({ snapshot, rating, feedbackPending, feedbackError, onFeedback }: ResultViewProps) {
  const { result } = snapshot;
  const empty = result.rows.length === 0;
  const uid = useId();
  const rowCount = result.rows.length.toLocaleString("vi-VN");
  return (
    <div className="flex flex-col gap-6">
      {result.insight && (
        <AnswerSection id={`${uid}-insight`} title="Nhận định">
          <p className="max-w-[70ch] whitespace-pre-wrap border-l-4 border-accent pl-4 text-xl font-medium text-ink">
            {result.insight}
          </p>
        </AnswerSection>
      )}
      {!empty && shouldDrawChart(result) && (
        <AnswerSection id={`${uid}-chart`} title="Biểu đồ">
          <ResultChart result={result} />
        </AnswerSection>
      )}
      <AnswerSection id={`${uid}-table`} title={`Bảng dữ liệu (${rowCount} dòng)`}>
        {empty ? (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
            {EMPTY_RESULT_TEXT}
          </p>
        ) : (
          <ResultTable result={result} />
        )}
      </AnswerSection>
      <AnswerSection id={`${uid}-sql`} title="Câu lệnh SQL">
        <SqlPreview sql={snapshot.sql} />
      </AnswerSection>
      <InfoBar
        version={snapshot.version}
        estimatedBytes={snapshot.estimated_bytes}
        feedback={<FeedbackButtons rating={rating} pending={feedbackPending} error={feedbackError} onRate={onFeedback} />}
      />
    </div>
  );
}
