"use client";

import { ChartColumn, Lightbulb, Table2 } from "lucide-react";
import { useId, useMemo } from "react";
import { formatCell, getColumnKind, getColumnLabel, toChartNumber, type ColumnKind } from "@/lib/columns";
import { EMPTY_RESULT_TEXT } from "@/lib/turn-ui";
import type { CompletedSnapshot, FeedbackRating, QueryResult } from "@/types/api";
import { AnswerSection } from "./AnswerSection";
import { FeedbackButtons } from "./FeedbackButtons";
import { InfoBar } from "./InfoBar";
import { ResultChart, shouldDrawChart } from "./ResultChart";
import { ResultTable } from "./ResultTable";
import { SqlCard } from "./SqlPreview";

interface ResultViewProps {
  snapshot: CompletedSnapshot;
  rating: FeedbackRating | null;
  feedbackPending: boolean;
  feedbackError: string | null;
  onFeedback: (rating: FeedbackRating) => void;
}

/** Tách câu "Giả định: …" của insight thành dòng phụ (chỉ trình bày, giữ nguyên chữ của BE). */
function splitInsight(insight: string): { main: string; assumption: string | null } {
  const at = insight.indexOf("Giả định:");
  if (at <= 0) return { main: insight, assumption: null };
  return { main: insight.slice(0, at).trim(), assumption: insight.slice(at).trim() };
}

interface Stat {
  label: string;
  value: string;
  note?: string;
}

const SUMMABLE: readonly ColumnKind[] = ["money", "number"];

/**
 * Dải 3 chỉ số tính từ `rows` đã có: giá trị cao nhất, tổng cột số chính, số dòng.
 * Chỉ khi ≥ 2 dòng và có cột tiền/số đếm (tỷ lệ không cộng được). Cột chính: `chart_spec.y` nếu cộng được,
 * nếu không lấy cột tiền/số đầu tiên.
 */
function summarize(result: QueryResult): Stat[] | null {
  const { rows, columns } = result;
  if (rows.length < 2) return null;
  const kinds = new Map(columns.map((c) => [c, getColumnKind(c, rows)] as const));
  const preferred = result.chart_spec?.y;
  const main =
    preferred && SUMMABLE.includes(kinds.get(preferred) ?? "text")
      ? preferred
      : columns.find((c) => SUMMABLE.includes(kinds.get(c) ?? "text"));
  if (!main) return null;
  const kind = kinds.get(main) ?? "number";
  const dim = result.chart_spec?.x ?? columns.find((c) => kinds.get(c) === "text");

  let maxIndex = -1;
  let maxValue = Number.NEGATIVE_INFINITY;
  let total = 0;
  rows.forEach((row, i) => {
    const v = toChartNumber(row[main]);
    if (v === null) return;
    total += v;
    if (v > maxValue) {
      maxValue = v;
      maxIndex = i;
    }
  });
  if (maxIndex < 0) return null;
  const mainLabel = getColumnLabel(main);
  const top = dim ? rows[maxIndex][dim] : null;
  return [
    {
      label: `Cao nhất · ${mainLabel}`,
      value: formatCell(maxValue, kind),
      note: top === null || top === undefined ? undefined : String(top),
    },
    { label: `Tổng · ${mainLabel}`, value: formatCell(Math.round(total * 100) / 100, kind) },
    { label: "Số dòng", value: rows.length.toLocaleString("vi-VN") },
  ];
}

/**
 * Kết quả `completed` (user_journey §3, US-07 → US-10): Nhận định → dải chỉ số → Biểu đồ → Bảng dữ liệu →
 * thẻ SQL → 👍/👎. Không vẽ biểu đồ khi chart_spec null, 1 dòng hoặc rỗng (US-08 AC3).
 * Rỗng → "Không có dữ liệu cho kỳ đã chọn". Badge trạng thái, thời gian, số dòng, dung lượng nằm ở đầu thẻ (TurnView).
 */
export function ResultView({ snapshot, rating, feedbackPending, feedbackError, onFeedback }: ResultViewProps) {
  const { result } = snapshot;
  const empty = result.rows.length === 0;
  const uid = useId();
  const stats = useMemo(() => summarize(result), [result]);
  const insight = result.insight ? splitInsight(result.insight) : null;
  const rowCount = result.rows.length.toLocaleString("vi-VN");

  return (
    <div className="flex flex-col gap-5">
      {insight && (
        <section aria-labelledby={`${uid}-insight`} className="flex gap-3 border-l-4 border-accent pl-4">
          <Lightbulb aria-hidden className="mt-1 h-5 w-5 shrink-0 text-accent-link" />
          <div className="flex min-w-0 flex-col gap-1.5">
            <h3 id={`${uid}-insight`} className="text-sm font-semibold text-muted">
              Nhận định
            </h3>
            <p className="max-w-[70ch] whitespace-pre-wrap text-xl font-medium text-ink">{insight.main}</p>
            {insight.assumption && (
              <p className="max-w-[80ch] whitespace-pre-wrap text-xs text-muted">{insight.assumption}</p>
            )}
          </div>
        </section>
      )}

      {!empty && stats && (
        <dl className="grid gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-line bg-surface-2 px-4 py-3">
              <dt className="truncate text-xs text-muted" title={s.label}>
                {s.label}
              </dt>
              <dd className="font-mono text-xl font-medium tabular-nums text-ink">{s.value}</dd>
              {s.note && (
                <dd className="truncate text-xs text-muted" title={s.note}>
                  {s.note}
                </dd>
              )}
            </div>
          ))}
        </dl>
      )}

      {!empty && shouldDrawChart(result) && (
        <AnswerSection id={`${uid}-chart`} title="Biểu đồ" icon={<ChartColumn aria-hidden className="h-4 w-4" />}>
          <ResultChart result={result} />
        </AnswerSection>
      )}

      <AnswerSection
        id={`${uid}-table`}
        title={`Bảng dữ liệu (${rowCount} dòng)`}
        icon={<Table2 aria-hidden className="h-4 w-4" />}
        bare
      >
        {empty ? (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
            {EMPTY_RESULT_TEXT}
          </p>
        ) : (
          <ResultTable result={result} />
        )}
      </AnswerSection>

      <SqlCard sql={snapshot.sql} version={snapshot.version} estimatedBytes={snapshot.estimated_bytes} />

      <InfoBar
        feedback={<FeedbackButtons rating={rating} pending={feedbackPending} error={feedbackError} onRate={onFeedback} />}
      />
    </div>
  );
}
