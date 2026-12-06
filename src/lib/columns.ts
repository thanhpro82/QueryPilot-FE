/**
 * Nhãn cột tiếng Việt + nhận diện cột tiền / tỷ lệ cho bảng kết quả.
 * TODO(KT-07): api_spec chỉ trả `columns` là tên cột, chưa có metadata kiểu/nhãn/cờ cắt dòng.
 * Đây là lớp tạm theo tên cột; khi BE có metadata thì thay bằng dữ liệu từ BE.
 */

import type { CellValue } from "@/types/api";
import { formatNumber, formatPct, formatUSD, toNumber } from "./format";

export type ColumnKind = "money" | "pct" | "number" | "text";

/** Số dòng tối đa BE trả; đủ số này thì hiện ghi chú "chỉ hiển thị 1.000 dòng đầu" (US-07 AC4). */
export const MAX_RESULT_ROWS = 1000;

/** Nhãn cho các alias hay gặp (theo business_glossary.md và bộ mock). Không có → giữ tên gốc. */
const COLUMN_LABELS: Record<string, string> = {
  category: "Danh mục",
  product_category: "Danh mục",
  department: "Ngành hàng",
  brand: "Thương hiệu",
  product_name: "Sản phẩm",
  month: "Tháng",
  order_month: "Tháng",
  year: "Năm",
  quarter: "Quý",
  country: "Quốc gia",
  state: "Bang/Tỉnh",
  city: "Thành phố",
  status: "Trạng thái",
  traffic_source: "Nguồn truy cập",
  event_type: "Loại sự kiện",
  browser: "Trình duyệt",
  distribution_center: "Kho phân phối",
  net_revenue: "Doanh thu thuần (USD)",
  revenue: "Doanh thu (USD)",
  completed_revenue: "Doanh thu đã hoàn tất (USD)",
  gmv: "GMV (USD)",
  aov: "Giá trị đơn trung bình (USD)",
  avg_sale_price: "Giá bán trung bình (USD)",
  order_count: "Số đơn",
  orders: "Số đơn",
  valid_orders: "Số đơn hợp lệ",
  items_sold: "Số sản phẩm bán ra",
  customers: "Số khách mua",
  new_users: "Khách hàng mới",
  sessions: "Số phiên",
  home_sessions: "Phiên xem trang chủ",
  department_sessions: "Phiên xem ngành hàng",
  product_sessions: "Phiên xem sản phẩm",
  cart_sessions: "Phiên thêm giỏ",
  purchase_sessions: "Phiên mua hàng",
  conversion_rate_pct: "Tỷ lệ chuyển đổi (%)",
  cancel_rate_pct: "Tỷ lệ hủy đơn (%)",
  return_rate_pct: "Tỷ lệ hoàn trả (%)",
  cart_abandon_rate_pct: "Tỷ lệ bỏ giỏ (%)",
  revenue_share_pct: "Tỷ trọng doanh thu (%)",
};

/** Cột tiền tệ (USD) — so khớp tên đầy đủ hoặc hậu tố. */
const MONEY_COLUMNS = new Set([
  "net_revenue",
  "revenue",
  "completed_revenue",
  "gmv",
  "aov",
  "avg_sale_price",
  "sale_price",
  "retail_price",
  "product_retail_price",
  "inventory_value",
  "revenue_per_customer",
]);
const MONEY_SUFFIXES = ["_revenue", "_usd", "_gmv"];

export function getColumnLabel(column: string): string {
  return COLUMN_LABELS[column] ?? column;
}

export function isPctColumn(column: string): boolean {
  return column.endsWith("_pct");
}

export function isMoneyColumn(column: string): boolean {
  if (isPctColumn(column)) return false;
  return MONEY_COLUMNS.has(column) || MONEY_SUFFIXES.some((s) => column.endsWith(s));
}

/** Xác định loại cột: theo tên trước, sau đó xem dữ liệu có phải số không. */
export function getColumnKind(
  column: string,
  rows: readonly Record<string, CellValue>[] = [],
): ColumnKind {
  if (isPctColumn(column)) return "pct";
  if (isMoneyColumn(column)) return "money";
  const sample = rows.find((r) => r[column] !== null && r[column] !== undefined)?.[column];
  if (typeof sample === "number") return "number";
  return "text";
}

/** Định dạng một ô theo loại cột. */
export function formatCell(value: CellValue | undefined, kind: ColumnKind): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Có" : "Không";
  switch (kind) {
    case "money":
      return formatUSD(value);
    case "pct":
      return formatPct(value);
    case "number":
      return formatNumber(value);
    default:
      return String(value);
  }
}

/** Giá trị số cho biểu đồ Recharts (chuỗi Decimal → number; không chuyển được → null). */
export function toChartNumber(value: CellValue | undefined): number | null {
  if (typeof value === "number" || typeof value === "string") return toNumber(value);
  return null;
}

/** Căn phải cho cột số. */
export function isNumericKind(kind: ColumnKind): boolean {
  return kind !== "text";
}
