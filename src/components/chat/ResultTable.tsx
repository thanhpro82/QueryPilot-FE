"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { formatCell, getColumnKind, getColumnLabel, isNumericKind, rowCountNote } from "@/lib/columns";
import type { QueryResult } from "@/types/api";

/**
 * Bảng kết quả (US-07): đủ cột theo `result.columns`, đúng thứ tự, tiêu đề tiếng Việt theo KPI_COLUMNS
 * (TODO(KT-07)); tiền `$12,345.67`, tỷ lệ 1 chữ số thập phân; cột số căn phải.
 * Đúng 1.000 dòng → "Đang hiển thị 1.000 dòng" (US-07 AC4). Bảng rỗng do ResultView xử lý (US-07 AC3).
 *
 * Giao diện (Việc 3): không cuộn dọc riêng — trang cuộn, tiêu đề cột dính đầu vùng hội thoại.
 * Cuộn ngang CHỈ bật khi bảng thật sự rộng hơn khung (đo bằng ResizeObserver); khi đó tiêu đề dính trong khung.
 * Số dùng IBM Plex Mono (chữ số đều nhau) vì Be Vietnam Pro không có chữ số dạng bảng (tnum).
 */
export function ResultTable({ result }: { result: QueryResult }) {
  const kinds = result.columns.map((c) => getColumnKind(c, result.rows));
  const note = rowCountNote(result.rows.length);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const table = tableRef.current;
    if (!wrap || !table || typeof ResizeObserver === "undefined") return;
    const measure = () => setOverflowing(table.scrollWidth > wrap.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div
        ref={wrapRef}
        tabIndex={overflowing ? 0 : undefined}
        role={overflowing ? "region" : undefined}
        aria-label={overflowing ? "Bảng dữ liệu (cuộn ngang để xem thêm cột)" : undefined}
        className={`rounded-lg border border-line ${overflowing ? "overflow-x-auto" : ""}`}
      >
        <table ref={tableRef} className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              {result.columns.map((column, i) => (
                <th
                  key={column}
                  scope="col"
                  title={column}
                  className={`sticky top-0 z-10 border-b border-line bg-surface-2 px-4 py-2.5 align-bottom text-xs font-semibold text-ink first:rounded-tl-lg last:rounded-tr-lg ${
                    isNumericKind(kinds[i]) ? "text-right" : "text-left"
                  }`}
                >
                  {getColumnLabel(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row, r) => (
              <tr key={r} className="even:bg-surface-2/60 hover:bg-accent-soft/50">
                {result.columns.map((column, i) => (
                  <td
                    key={column}
                    className={`border-b border-line px-4 py-2 ${
                      isNumericKind(kinds[i])
                        ? "whitespace-nowrap text-right font-mono text-[0.9375rem] tabular-nums"
                        : "text-left"
                    }`}
                  >
                    {formatCell(row[column], kinds[i])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <p className="text-xs text-muted">{note}</p>}
    </div>
  );
}
