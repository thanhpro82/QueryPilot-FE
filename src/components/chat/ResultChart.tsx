"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResolvedTheme } from "@/components/theme/useResolvedTheme";
import {
  formatCell,
  formatLabel,
  getColumnKind,
  getColumnLabel,
  hasDistinctValues,
  toChartNumber,
} from "@/lib/columns";
import type { ChartSpec, QueryResult } from "@/types/api";

/**
 * Có vẽ biểu đồ không (US-08 AC3): cần chart_spec, ≥ 2 dòng, x, y trỏ đến cột có thật và mỗi dòng
 * có nhãn trục X riêng (BUG-04: trục X lặp "2025" → chỉ hiện bảng, không vẽ biểu đồ gây hiểu sai).
 */
export function shouldDrawChart(result: QueryResult): result is QueryResult & { chart_spec: ChartSpec } {
  const spec = result.chart_spec;
  return (
    spec !== null &&
    result.rows.length > 1 &&
    result.columns.includes(spec.x) &&
    result.columns.includes(spec.y) &&
    hasDistinctValues(result.rows, spec.x)
  );
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Màu theo chế độ sáng/tối (Recharts cần mã màu cụ thể cho SVG). */
const CHART_COLORS = {
  light: { series: "#2563eb", axis: "#5b6478", grid: "#e4e7ef", cursor: "rgba(37,99,235,0.08)", dotRing: "#ffffff" },
  dark: { series: "#60a5fa", axis: "#9aa4bd", grid: "#26304a", cursor: "rgba(141,184,255,0.12)", dotRing: "#121a2e" },
} as const;

/** Cỡ chữ nhãn trục (≥ 13px, không xoay). */
const TICK_FONT = 13;
/** Thanh ngang khi > 8 danh mục (UI-1). */
const HORIZONTAL_MIN = 9;
const BAR_ROW_PX = 28;
const LABEL_MAX_CHARS = 24;

interface Point {
  x: string;
  y: number | null;
}

function truncate(label: string): string {
  return label.length > LABEL_MAX_CHARS ? `${label.slice(0, LABEL_MAX_CHARS - 1)}…` : label;
}

/**
 * Biểu đồ một chuỗi số liệu (US-08): bar khi so sánh theo nhóm, line khi theo thời gian — theo `chart_spec.type`.
 * Một chuỗi nên không có chú giải; tiêu đề nêu chỉ số. Rê chuột thấy giá trị chính xác (US-08 AC4).
 * UI-1 (Hân duyệt 08/12): bar > 8 danh mục → thanh ngang, đúng thứ tự dòng BE trả (dòng đầu ở trên cùng),
 * cao ~28px mỗi thanh, nhãn dài cắt bớt và hiện đầy đủ khi rê chuột. ≤ 8 danh mục giữ cột đứng.
 */
export function ResultChart({ result }: { result: QueryResult & { chart_spec: ChartSpec } }) {
  const theme = useResolvedTheme();
  const gradientId = `qp-area-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const colors = CHART_COLORS[theme];
  const { type, x, y } = result.chart_spec;
  const yKind = getColumnKind(y, result.rows);
  const xKind = getColumnKind(x, result.rows);
  const xLabel = getColumnLabel(x);
  const yLabel = getColumnLabel(y);
  const data: Point[] = result.rows.map((row) => ({
    x: formatLabel(row[x], xKind),
    y: toChartNumber(row[y]),
  }));
  const horizontal = type === "bar" && data.length >= HORIZONTAL_MIN;

  const formatY = (value: unknown) => formatCell(typeof value === "number" ? value : null, yKind);
  const tickY = (value: number) =>
    yKind === "money" ? `$${compact.format(value)}` : yKind === "pct" ? `${value}%` : compact.format(value);
  const tick = { fontSize: TICK_FONT, fill: colors.axis };

  const tooltip = (
    <Tooltip
      formatter={(value) => [formatY(value), yLabel]}
      labelFormatter={(label) => `${xLabel}: ${String(label)}`}
      contentStyle={{
        fontSize: 14,
        borderRadius: 10,
        background: "var(--surface)",
        border: "1px solid var(--line)",
        boxShadow: "var(--elev-raised)",
        color: "var(--ink)",
      }}
      labelStyle={{ color: "var(--ink)", fontWeight: 600 }}
      itemStyle={{ color: "var(--ink)" }}
      cursor={type === "line" ? { stroke: colors.series, strokeDasharray: "4 4", strokeOpacity: 0.5 } : { fill: colors.cursor }}
    />
  );

  let chart;
  let height: number | undefined;
  if (horizontal) {
    const longest = Math.min(LABEL_MAX_CHARS, Math.max(...data.map((d) => d.x.length)));
    const labelWidth = Math.min(240, Math.max(80, Math.round(longest * 8.2) + 16));
    height = data.length * BAR_ROW_PX + 48;
    chart = (
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 4 }} barCategoryGap={6}>
        <CartesianGrid horizontal={false} stroke={colors.grid} />
        <XAxis type="number" tickFormatter={tickY} tick={tick} stroke={colors.grid} />
        <YAxis
          type="category"
          dataKey="x"
          width={labelWidth}
          interval={0}
          tick={tick}
          tickFormatter={(v: string) => truncate(String(v))}
          stroke={colors.grid}
        />
        {tooltip}
        <Bar dataKey="y" name={yLabel} fill={colors.series} radius={[0, 6, 6, 0]} maxBarSize={20} />
      </BarChart>
    );
  } else {
    const axes = (
      <>
        <CartesianGrid vertical={false} stroke={colors.grid} />
        <XAxis
          dataKey="x"
          tick={tick}
          tickFormatter={(v: string) => truncate(String(v))}
          stroke={colors.grid}
          interval={type === "bar" ? 0 : "preserveStartEnd"}
          height={32}
        />
        <YAxis tickFormatter={tickY} tick={tick} stroke={colors.grid} width={68} />
        {tooltip}
      </>
    );
    chart =
      type === "line" ? (
        // Mockup 09/12: đường + vùng tô chuyển màu nhạt dần xuống trục (cùng dữ liệu, chỉ đổi cách vẽ).
        <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors.series} stopOpacity={0.28} />
              <stop offset="100%" stopColor={colors.series} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          {axes}
          <Area
            type="monotone"
            dataKey="y"
            name={yLabel}
            stroke={colors.series}
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={{ r: 3, fill: colors.series, stroke: colors.dotRing, strokeWidth: 1.5 }}
            activeDot={{ r: 6, fill: colors.series, stroke: colors.dotRing, strokeWidth: 2 }}
            connectNulls
          />
        </AreaChart>
      ) : (
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          {axes}
          <Bar dataKey="y" name={yLabel} fill={colors.series} radius={[6, 6, 0, 0]} maxBarSize={48} />
        </BarChart>
      );
  }

  return (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="text-sm text-ink">
        {yLabel} theo {xLabel.toLowerCase()}
      </figcaption>
      <div className={`w-full ${horizontal ? "" : "h-64 sm:h-72"}`} style={horizontal ? { height } : undefined}>
        <ResponsiveContainer width="100%" height="100%">
          {chart}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
