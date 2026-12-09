"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useResolvedTheme } from "@/components/theme/useResolvedTheme";
import { formatCell, getColumnKind, getColumnLabel, toChartNumber } from "@/lib/columns";
import type { ChartSpec, QueryResult } from "@/types/api";

/** Có vẽ biểu đồ không (US-08 AC3): cần chart_spec, ≥ 2 dòng và x, y trỏ đến cột có thật. */
export function shouldDrawChart(result: QueryResult): result is QueryResult & { chart_spec: ChartSpec } {
  const spec = result.chart_spec;
  return (
    spec !== null &&
    result.rows.length > 1 &&
    result.columns.includes(spec.x) &&
    result.columns.includes(spec.y)
  );
}

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

/** Màu theo chế độ sáng/tối (Recharts cần mã màu cụ thể cho SVG). */
const CHART_COLORS = {
  light: { series: "#2563eb", axis: "#52525b", grid: "#e4e4e7", cursor: "rgba(37,99,235,0.08)" },
  dark: { series: "#3b82f6", axis: "#a1a1aa", grid: "#27272a", cursor: "rgba(96,165,250,0.12)" },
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
  const colors = CHART_COLORS[theme];
  const { type, x, y } = result.chart_spec;
  const yKind = getColumnKind(y, result.rows);
  const xLabel = getColumnLabel(x);
  const yLabel = getColumnLabel(y);
  const data: Point[] = result.rows.map((row) => ({
    x: row[x] === null || row[x] === undefined ? "—" : String(row[x]),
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
        borderRadius: 6,
        background: "var(--surface)",
        border: "1px solid var(--line)",
        color: "var(--ink)",
      }}
      labelStyle={{ color: "var(--ink)", fontWeight: 600 }}
      itemStyle={{ color: "var(--ink)" }}
      cursor={{ fill: colors.cursor }}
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
        <Bar dataKey="y" name={yLabel} fill={colors.series} radius={[0, 3, 3, 0]} maxBarSize={20} />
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
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          {axes}
          <Line
            type="monotone"
            dataKey="y"
            name={yLabel}
            stroke={colors.series}
            strokeWidth={2}
            dot={{ r: 3, fill: colors.series }}
            activeDot={{ r: 5 }}
            connectNulls
          />
        </LineChart>
      ) : (
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          {axes}
          <Bar dataKey="y" name={yLabel} fill={colors.series} radius={[3, 3, 0, 0]} maxBarSize={48} />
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
