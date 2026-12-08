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

interface Point {
  x: string;
  y: number | null;
}

/**
 * Biểu đồ một chuỗi số liệu (US-08): bar khi so sánh theo nhóm, line khi theo thời gian — theo `chart_spec.type`.
 * Một chuỗi nên không có chú giải; tiêu đề nêu chỉ số. Rê chuột thấy giá trị chính xác (US-08 AC4).
 */
export function ResultChart({ result }: { result: QueryResult & { chart_spec: ChartSpec } }) {
  const { type, x, y } = result.chart_spec;
  const yKind = getColumnKind(y, result.rows);
  const xLabel = getColumnLabel(x);
  const yLabel = getColumnLabel(y);
  const data: Point[] = result.rows.map((row) => ({
    x: row[x] === null || row[x] === undefined ? "—" : String(row[x]),
    y: toChartNumber(row[y]),
  }));
  const manyBars = type === "bar" && data.length > 8;

  const formatY = (value: unknown) => formatCell(typeof value === "number" ? value : null, yKind);
  const tickY = (value: number) =>
    yKind === "money" ? `$${compact.format(value)}` : yKind === "pct" ? `${value}%` : compact.format(value);

  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.12} />
      <XAxis
        dataKey="x"
        tick={{ fontSize: 11, fill: "currentColor" }}
        stroke="currentColor"
        strokeOpacity={0.3}
        interval={manyBars ? 0 : "preserveStartEnd"}
        angle={manyBars ? -35 : 0}
        textAnchor={manyBars ? "end" : "middle"}
        height={manyBars ? 90 : 30}
      />
      <YAxis
        tickFormatter={tickY}
        tick={{ fontSize: 11, fill: "currentColor" }}
        stroke="currentColor"
        strokeOpacity={0.3}
        width={64}
      />
      <Tooltip
        formatter={(value) => [formatY(value), yLabel]}
        labelFormatter={(label) => `${xLabel}: ${String(label)}`}
        contentStyle={{ fontSize: 12, borderRadius: 6 }}
        cursor={{ fill: "currentColor", fillOpacity: 0.06 }}
      />
    </>
  );

  return (
    <figure className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
      <figcaption className="text-sm font-medium">
        {yLabel} theo {xLabel.toLowerCase()}
      </figcaption>
      <div className="h-56 w-full text-zinc-600 sm:h-72 dark:text-zinc-400">
        <ResponsiveContainer width="100%" height="100%">
          {type === "line" ? (
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              {axes}
              <Line
                type="monotone"
                dataKey="y"
                name={yLabel}
                stroke="#2563eb"
                strokeWidth={2}
                dot={{ r: 3, fill: "#2563eb" }}
                activeDot={{ r: 5 }}
                connectNulls
              />
            </LineChart>
          ) : (
            <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              {axes}
              <Bar dataKey="y" name={yLabel} fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
