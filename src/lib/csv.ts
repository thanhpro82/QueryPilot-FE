/**
 * Xuất bảng kết quả ra CSV (FE #18). Làm hoàn toàn ở FE, không đổi API.
 * - UTF-8 có BOM (`﻿`) để Microsoft Excel nhận đúng tiếng Việt.
 * - RFC 4180: phân tách bằng dấu phẩy, xuống dòng CRLF; ô có dấu phẩy, ngoặc kép hoặc xuống dòng được bọc
 *   trong ngoặc kép, ngoặc kép bên trong nhân đôi.
 * - Tiêu đề cột dùng nhãn tiếng Việt như trên bảng; giá trị giữ nguyên số thô (không "US$", không dấu chấm
 *   hàng nghìn) để Excel còn tính toán được. Ô trống (null) → để trống.
 * - Chống chèn công thức (CSV injection, OWASP): chuỗi chữ bắt đầu bằng = + - @ hoặc tab/CR được thêm dấu `'`
 *   phía trước. Chuỗi là số hợp lệ (vd Decimal "-12.5" từ BE) giữ nguyên.
 */

import type { CellValue } from "@/types/api";
import { getColumnLabel } from "./columns";

const BOM = "﻿";
const NEEDS_QUOTE = /[",\r\n]/;
const FORMULA_START = /^[=+\-@\t\r]/;
const NUMERIC = /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/;

function cellText(value: CellValue | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  const text = String(value);
  return FORMULA_START.test(text) && !NUMERIC.test(text.trim()) ? `'${text}` : text;
}

function escapeCell(text: string): string {
  return NEEDS_QUOTE.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Nội dung file CSV (đã có BOM) từ danh sách cột và dòng của kết quả. */
export function toCsv(columns: readonly string[], rows: readonly Record<string, CellValue>[]): string {
  const header = columns.map((c) => escapeCell(getColumnLabel(c))).join(",");
  const body = rows.map((row) => columns.map((c) => escapeCell(cellText(row[c]))).join(","));
  return BOM + [header, ...body].join("\r\n") + "\r\n";
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Tên file gợi nhớ theo giờ máy người dùng: `querypilot-YYYYMMDD-HHmm.csv`. */
export function csvFileName(now: Date = new Date()): string {
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  return `querypilot-${date}-${pad(now.getHours())}${pad(now.getMinutes())}.csv`;
}

/** Tải file CSV về máy (chỉ gọi ở trình duyệt, trong sự kiện bấm nút). */
export function downloadCsv(columns: readonly string[], rows: readonly Record<string, CellValue>[]): void {
  const blob = new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = csvFileName();
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Trả bộ nhớ sau khi trình duyệt đã bắt đầu tải.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
