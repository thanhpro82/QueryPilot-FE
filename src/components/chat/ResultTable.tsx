import { formatCell, getColumnKind, getColumnLabel, isNumericKind, rowCountNote } from "@/lib/columns";
import type { QueryResult } from "@/types/api";

/**
 * Bảng kết quả (US-07): đủ cột theo `result.columns`, đúng thứ tự, tiêu đề tiếng Việt theo KPI_COLUMNS
 * (TODO(KT-07)); tiền `$12,345.67`, tỷ lệ 1 chữ số thập phân; cột số căn phải.
 * Đúng 1.000 dòng → "Đang hiển thị 1.000 dòng" (US-07 AC4). Bảng rỗng do ResultView xử lý (US-07 AC3).
 */
export function ResultTable({ result }: { result: QueryResult }) {
  const kinds = result.columns.map((c) => getColumnKind(c, result.rows));
  const note = rowCountNote(result.rows.length);
  return (
    <div className="flex flex-col gap-1">
      <div className="max-h-[400px] overflow-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="min-w-full border-collapse text-sm">
          <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900">
            <tr>
              {result.columns.map((column, i) => (
                <th
                  key={column}
                  scope="col"
                  title={column}
                  className={`whitespace-nowrap border-b border-zinc-200 px-3 py-2 font-semibold dark:border-zinc-800 ${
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
              <tr key={r} className="odd:bg-white even:bg-zinc-50/60 dark:odd:bg-zinc-950 dark:even:bg-zinc-900/60">
                {result.columns.map((column, i) => (
                  <td
                    key={column}
                    className={`whitespace-nowrap border-b border-zinc-100 px-3 py-1.5 dark:border-zinc-900 ${
                      isNumericKind(kinds[i]) ? "text-right tabular-nums" : "text-left"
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
      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        {note ?? `${result.rows.length.toLocaleString("vi-VN")} dòng`}
      </p>
    </div>
  );
}
