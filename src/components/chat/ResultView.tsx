"use client";

import { ChartColumn, Download, Lightbulb, Minus, Table2, TrendingDown, TrendingUp } from "lucide-react";
import { useId, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import {
  formatCell,
  formatLabel,
  getColumnKind,
  getColumnLabel,
  hasDistinctValues,
  toChartNumber,
  type ColumnKind,
} from "@/lib/columns";
import { downloadCsv } from "@/lib/csv";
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

interface Delta {
  dir: "up" | "down" | "flat";
  text: string;
}

interface Stat {
  label: string;
  value: string;
  note?: string;
  delta?: Delta;
}

/** Nhãn kỳ dạng thời gian: năm, năm-tháng, năm-tháng-ngày (ISO), số năm, hoặc YYYYMM (202507). */
const TIME_LABEL = /^\d{4}((0[1-9]|1[0-2])|-\d{2}(-\d{2})?)?([T ].*)?$/;

/**
 * Chuỗi theo thời gian, xếp TĂNG DẦN (kỳ cuối là kỳ gần nhất) — chỉ khi đó mới so sánh kỳ cuối với kỳ trước.
 * Nhãn không phải dạng thời gian hoặc thứ tự khác → không so sánh (tránh hiện % sai).
 */
function isAscendingTime(values: readonly unknown[]): boolean {
  if (values.length < 2) return false;
  const labels = values.map((v) => (v === null || v === undefined ? "" : String(v).trim()));
  if (!labels.every((l) => TIME_LABEL.test(l))) return false;
  return labels.every((l, i) => i === 0 || labels[i - 1] < l);
}

const pctFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** So sánh kỳ cuối với kỳ liền trước. Cột tỷ lệ (%) → chênh lệch điểm %; cột khác → % thay đổi. */
function compareLast(last: number, prev: number, kind: ColumnKind): Delta | null {
  const diff = last - prev;
  if (kind === "pct") {
    const dir = diff > 0 ? "up" : diff < 0 ? "down" : "flat";
    return { dir, text: `${pctFormatter.format(Math.abs(diff))} điểm % so với kỳ trước` };
  }
  if (prev === 0) return null;
  const change = (diff / Math.abs(prev)) * 100;
  const dir = change > 0.05 ? "up" : change < -0.05 ? "down" : "flat";
  return { dir, text: `${pctFormatter.format(Math.abs(change))}% so với kỳ trước` };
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
  // Cột nhãn: trục X nếu mỗi dòng một giá trị; không thì cột chữ đầu tiên như vậy (BUG-04: x = `year` lặp).
  const dim = [result.chart_spec?.x, ...columns.filter((c) => kinds.get(c) === "text" || kinds.get(c) === "period")].find(
    (c): c is string => !!c && columns.includes(c) && hasDistinctValues(rows, c),
  );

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
  const dimKind = (dim && kinds.get(dim)) || "text";
  const stats: Stat[] = [
    { label: `Tổng · ${mainLabel}`, value: formatCell(Math.round(total * 100) / 100, kind) },
    {
      label: `Cao nhất · ${mainLabel}`,
      value: formatCell(maxValue, kind),
      note: top === null || top === undefined ? undefined : formatLabel(top, dimKind),
    },
  ];

  // Ô thứ ba: kỳ gần nhất + so với kỳ trước (chuỗi thời gian tăng dần); còn lại: số dòng.
  const last = toChartNumber(rows[rows.length - 1][main]);
  const prev = toChartNumber(rows[rows.length - 2][main]);
  if (dim && last !== null && prev !== null && isAscendingTime(rows.map((r) => r[dim]))) {
    stats.push({
      label: `Kỳ gần nhất · ${mainLabel}`,
      value: formatCell(last, kind),
      note: formatLabel(rows[rows.length - 1][dim], dimKind),
      delta: compareLast(last, prev, kind) ?? undefined,
    });
  } else {
    stats.push({ label: "Số dòng", value: rows.length.toLocaleString("vi-VN") });
  }
  return stats;
}

const DELTA_STYLE: Record<Delta["dir"], { className: string; Icon: typeof TrendingUp; word: string }> = {
  up: { className: "text-success", Icon: TrendingUp, word: "Tăng" },
  down: { className: "text-danger", Icon: TrendingDown, word: "Giảm" },
  flat: { className: "text-muted", Icon: Minus, word: "Không đổi" },
};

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
        <section
          aria-labelledby={`${uid}-insight`}
          className="flex gap-3 rounded-xl border border-accent/20 bg-accent-soft/60 px-4 py-3.5"
        >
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
          {stats.map((s) => {
            const delta = s.delta ? DELTA_STYLE[s.delta.dir] : null;
            return (
              <div
                key={s.label}
                className="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-surface px-4 py-3.5 shadow-card"
              >
                <dt className="line-clamp-2 text-xs font-medium text-muted" title={s.label}>
                  {s.label}
                </dt>
                <dd className="text-2xl font-bold tracking-tight tabular-nums text-ink">{s.value}</dd>
                {s.delta && delta && (
                  <dd className={`flex items-center gap-1 text-xs font-semibold ${delta.className}`}>
                    <delta.Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
                    <span className="sr-only">{delta.word} </span>
                    <span className="truncate">{s.delta.text}</span>
                  </dd>
                )}
                {s.note && (
                  <dd className="truncate text-xs text-muted" title={s.note}>
                    {s.note}
                  </dd>
                )}
              </div>
            );
          })}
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
        aside={
          // FE #18: chỉ hiện khi có dữ liệu; xuất đủ mọi dòng BE trả về (tối đa 1.000), không chỉ phần đang thấy.
          !empty && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => downloadCsv(result.columns, result.rows)}
              title="Tải bảng dữ liệu dạng CSV, mở được bằng Excel hoặc Google Sheets"
            >
              <Download aria-hidden className="h-4 w-4" /> Tải CSV
            </Button>
          )
        }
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
