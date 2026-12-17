/**
 * Hàm định dạng hiển thị (spec FE §8). Mọi hàm nhận `number | string` vì api_spec
 * trả Decimal và số nguyên ngoài miền an toàn của JavaScript dưới dạng chuỗi.
 * Chuỗi không phải số → trả nguyên văn; null/undefined/rỗng → "—". Không bao giờ ném lỗi.
 */

import { BYTES_PER_MIB } from "./config";

export type NumericInput = number | string | null | undefined;

export const EMPTY_DISPLAY = "—";

const NUMERIC_STRING = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;
const INTEGER_STRING = /^\d+$/;

/** Chuyển sang số hữu hạn để hiển thị/vẽ biểu đồ; không chuyển được → null. */
export function toNumber(value: NumericInput): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const trimmed = value.trim();
  if (trimmed === "" || !NUMERIC_STRING.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function fallback(value: NumericInput): string {
  if (value === null || value === undefined) return EMPTY_DISPLAY;
  const text = String(value).trim();
  return text === "" ? EMPTY_DISPLAY : text;
}

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "12345.678" → "$12,345.68" */
export function formatUSD(value: NumericInput): string {
  const n = toNumber(value);
  return n === null ? fallback(value) : usdFormatter.format(n);
}

const pctFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/**
 * Tỷ lệ đã ở thang 0–100 theo business_glossary (M09, M10, M27, M29 đều `* 100`) → KHÔNG nhân 100.
 * 12.34 → "12.3%". Cột nào là tỷ lệ do lib/columns.ts quyết định (TODO(KT-07)).
 */
export function formatPct(value: NumericInput): string {
  const n = toNumber(value);
  return n === null ? fallback(value) : `${pctFormatter.format(n)}%`;
}

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Số thường trong bảng/biểu đồ: 1234567.891 → "1,234,567.89" (cùng kiểu với tiền USD). */
export function formatNumber(value: NumericInput): string {
  const n = toNumber(value);
  return n === null ? fallback(value) : numberFormatter.format(n);
}

const mibFormatter = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const byteFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });

/** Số byte nguyên, giữ chính xác cả khi là chuỗi số nguyên lớn (dùng BigInt). */
function formatByteCount(value: number | string): string {
  if (typeof value === "string" && INTEGER_STRING.test(value.trim())) {
    return BigInt(value.trim()).toLocaleString("vi-VN");
  }
  const n = toNumber(value);
  return n === null ? String(value) : byteFormatter.format(Math.round(n));
}

/** 133245462 → "127,07 MiB" */
export function formatMiB(value: NumericInput): string {
  const n = toNumber(value);
  return n === null ? fallback(value) : `${mibFormatter.format(n / BYTES_PER_MIB)} MiB`;
}

/** "133245462" → "127,07 MiB (133.245.462 byte)" */
export function formatBytes(value: NumericInput): string {
  const n = toNumber(value);
  if (n === null || value === null || value === undefined) return fallback(value);
  return `${formatMiB(n)} (${formatByteCount(value)} byte)`;
}

/** MiB (nhập ở form Admin) → byte nguyên để gửi BE. */
export function mibToBytes(mib: number): number {
  return Math.round(mib * BYTES_PER_MIB);
}

/** byte → MiB (số) để điền sẵn vào form. */
export function bytesToMib(bytes: number): number {
  return bytes / BYTES_PER_MIB;
}

const secondsFormatter = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/** "Tổng thời gian của lượt hỏi" do FE tự đo, gồm cả lúc chờ duyệt (TODO(KT-08)): 3240 → "3,2 giây". */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return EMPTY_DISPLAY;
  return `${secondsFormatter.format(ms / 1000)} giây`;
}

const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "medium",
});

/** Thời điểm UTC ISO 8601 → giờ địa phương người xem. Chuỗi lỗi → trả nguyên văn. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return EMPTY_DISPLAY;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormatter.format(date);
}
