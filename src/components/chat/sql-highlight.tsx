import type { ReactNode } from "react";

/**
 * Tô màu SQL tối giản (không thư viện): từ khóa, hàm, chuỗi, số, chú thích, tên bảng trong dấu `.
 * Chỉ để hiển thị; không phân tích hay sửa câu SQL.
 */
const KEYWORDS = new Set(
  (
    "SELECT FROM WHERE AND OR NOT IN AS ON JOIN LEFT RIGHT INNER OUTER FULL CROSS GROUP BY ORDER HAVING LIMIT " +
    "OFFSET WITH UNION ALL DISTINCT CASE WHEN THEN ELSE END IS NULL BETWEEN LIKE OVER PARTITION ASC DESC " +
    "TRUE FALSE INTERVAL QUALIFY WINDOW ROWS RANGE UNNEST EXCEPT INTERSECT USING"
  ).split(" "),
);

const TOKEN =
  /(--[^\n]*)|('(?:[^'\\]|\\.)*')|(`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+|[^\sA-Za-z0-9_'`-]+|-)/g;
const CALL_AFTER = /^\s*\(/;

export function highlightSql(sql: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of sql.matchAll(TOKEN)) {
    const index = m.index ?? 0;
    if (index > last) out.push(sql.slice(last, index));
    last = index + m[0].length;
    const key = i++;
    const [text, comment, str, ident, num, word] = m;
    const call = word !== undefined && CALL_AFTER.test(sql.slice(last));
    if (comment) out.push(<span key={key} className="sql-comment">{text}</span>);
    else if (str) out.push(<span key={key} className="sql-string">{text}</span>);
    else if (ident) out.push(<span key={key} className="sql-ident">{text}</span>);
    else if (num) out.push(<span key={key} className="sql-number">{text}</span>);
    else if (word && KEYWORDS.has(word.toUpperCase())) out.push(<span key={key} className="sql-keyword">{text}</span>);
    else if (word && call) out.push(<span key={key} className="sql-function">{text}</span>);
    else out.push(text);
  }
  if (last < sql.length) out.push(sql.slice(last));
  return out;
}
