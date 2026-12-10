/**
 * Nhãn cột tiếng Việt + loại hiển thị (tiền / tỷ lệ / số) cho bảng kết quả.
 * TODO(KT-07): api_spec chỉ trả `columns` là tên cột; Vũ đề xuất BE bổ sung metadata cột và cờ truncated
 * nhưng chưa đặt tên. Tạm thời (theo phản hồi Vũ 06/12, PR #4):
 * - KPI đã biết: nhãn + đơn vị lấy theo business_glossary.md (bảng KPI_COLUMNS, có mã M-xx).
 * - Tỷ lệ trong glossary đã ở thang 0–100 → định dạng trực tiếp, không nhân 100.
 * - Hậu tố `_pct` chỉ là dấu hiệu BỔ SUNG (Agent chưa bảo đảm hậu tố này cho mọi tỷ lệ).
 * - Cột lạ: giữ tên gốc, không tự đoán đơn vị (chỉ định dạng số thường nếu dữ liệu là số).
 */

import type { CellValue } from "@/types/api";
import { formatNumber, formatPct, formatUSD, toNumber } from "./format";

/** `period`: kỳ tháng YYYYMM, hiển thị "MM/YYYY" (BUG-05). */
export type ColumnKind = "money" | "pct" | "number" | "period" | "text";

interface KpiColumn {
  /** Mã chỉ số trong business_glossary.md. */
  metric: string;
  label: string;
  kind: Exclude<ColumnKind, "text">;
}

/**
 * Alias cột hay gặp của các KPI trong business_glossary.md. Không có M12–M14 (giá vốn bị chặn, Q-01).
 * Alias là tên cột FE dự kiến Agent đặt; cột không có trong bảng này được coi là cột lạ.
 */
const KPI_COLUMNS: Record<string, KpiColumn> = {
  net_revenue: { metric: "M01", label: "Doanh thu thuần (USD)", kind: "money" },
  revenue: { metric: "M01", label: "Doanh thu thuần (USD)", kind: "money" },
  gmv: { metric: "M02", label: "GMV (USD)", kind: "money" },
  completed_revenue: { metric: "M03", label: "Doanh thu đã hoàn tất (USD)", kind: "money" },
  order_count: { metric: "M04", label: "Số đơn hàng", kind: "number" },
  orders: { metric: "M04", label: "Số đơn hàng", kind: "number" },
  valid_orders: { metric: "M05", label: "Số đơn hợp lệ", kind: "number" },
  items_sold: { metric: "M06", label: "Số sản phẩm bán ra", kind: "number" },
  aov: { metric: "M07", label: "Giá trị đơn hàng trung bình (USD)", kind: "money" },
  avg_sale_price: { metric: "M08", label: "Giá bán trung bình mỗi sản phẩm (USD)", kind: "money" },
  cancel_rate_pct: { metric: "M09", label: "Tỷ lệ hủy đơn (%)", kind: "pct" },
  cancel_rate: { metric: "M09", label: "Tỷ lệ hủy đơn (%)", kind: "pct" },
  return_rate_pct: { metric: "M10", label: "Tỷ lệ hoàn trả (%)", kind: "pct" },
  return_rate: { metric: "M10", label: "Tỷ lệ hoàn trả (%)", kind: "pct" },
  stock_on_hand: { metric: "M15", label: "Tồn kho hiện tại", kind: "number" },
  ton_kho: { metric: "M15", label: "Tồn kho hiện tại", kind: "number" },
  inventory_value: { metric: "M17", label: "Giá trị tồn kho theo giá niêm yết (USD)", kind: "money" },
  avg_inventory_age_days: { metric: "M18", label: "Tuổi tồn kho trung bình (ngày)", kind: "number" },
  avg_days_to_sell: { metric: "M19", label: "Số ngày bán được hàng trung bình", kind: "number" },
  avg_delivery_days: { metric: "M20", label: "Thời gian giao hàng trung bình (ngày)", kind: "number" },
  avg_processing_days: { metric: "M21", label: "Thời gian xử lý đơn trung bình (ngày)", kind: "number" },
  pending_orders: { metric: "M22", label: "Số đơn đang chờ giao", kind: "number" },
  new_users: { metric: "M23", label: "Khách hàng mới", kind: "number" },
  customers: { metric: "M24", label: "Khách hàng mua hàng", kind: "number" },
  revenue_per_customer: { metric: "M25", label: "Doanh thu trung bình mỗi khách (USD)", kind: "money" },
  sessions: { metric: "M26", label: "Số phiên truy cập", kind: "number" },
  conversion_rate_pct: { metric: "M27", label: "Tỷ lệ chuyển đổi phiên (%)", kind: "pct" },
  conversion_rate: { metric: "M27", label: "Tỷ lệ chuyển đổi phiên (%)", kind: "pct" },
  home_sessions: { metric: "M28", label: "Phiên xem trang chủ", kind: "number" },
  department_sessions: { metric: "M28", label: "Phiên xem ngành hàng", kind: "number" },
  product_sessions: { metric: "M28", label: "Phiên xem sản phẩm", kind: "number" },
  cart_sessions: { metric: "M28", label: "Phiên thêm giỏ", kind: "number" },
  purchase_sessions: { metric: "M28", label: "Phiên mua hàng", kind: "number" },
  cart_abandon_rate_pct: { metric: "M29", label: "Tỷ lệ bỏ giỏ hàng (%)", kind: "pct" },
  cart_abandon_rate: { metric: "M29", label: "Tỷ lệ bỏ giỏ hàng (%)", kind: "pct" },
};

/** Nhãn cho cột chiều (dimension) hay gặp — không mang đơn vị. Không có → giữ tên gốc. */
const DIMENSION_LABELS: Record<string, string> = {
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
};

/** Số dòng tối đa BE trả cho một kết quả. */
export const MAX_RESULT_ROWS = 1000;

/** Mã chỉ số glossary của cột (nếu là KPI đã biết). */
export function getColumnMetric(column: string): string | null {
  return KPI_COLUMNS[column]?.metric ?? null;
}

export function getColumnLabel(column: string): string {
  return KPI_COLUMNS[column]?.label ?? DIMENSION_LABELS[column] ?? column;
}

/**
 * Cột mã/kỳ: dữ liệu là số nhưng KHÔNG phải số lượng (BUG-05, issue BE #36) — mã ID, năm, tháng YYYYMM.
 * Không dấu phẩy hàng nghìn (2025 chứ không phải 2,025) và không cộng dồn.
 */
const CODE_COLUMN = /(^|_)(id|year|nam)$/i;
/** Cột kỳ tháng dạng YYYYMM (khóa phân vùng `created_ym`): 202507 → "07/2025". */
const PERIOD_COLUMN = /(^|_)(ym|yyyymm)$/i;
/** Cột tên "tháng" mà giá trị là số dạng YYYYMM (vd 202507) → cũng là kỳ tháng. */
const MONTH_COLUMN = /(^|_)(month|thang)$/i;
const YYYYMM = /^(\d{4})(0[1-9]|1[0-2])$/;

function isPeriodColumn(column: string, sample?: CellValue): boolean {
  if (PERIOD_COLUMN.test(column)) return true;
  return MONTH_COLUMN.test(column) && sample !== null && sample !== undefined && YYYYMM.test(String(sample));
}

/** 202507 → "07/2025"; giá trị không đúng dạng YYYYMM → nguyên văn. */
export function formatPeriod(value: CellValue | undefined): string {
  if (value === null || value === undefined) return "—";
  const m = YYYYMM.exec(String(value).trim());
  return m ? `${m[2]}/${m[1]}` : String(value);
}

/** Nhãn hiển thị cho giá trị ở cột chiều (trục X, ghi chú dải chỉ số): kỳ tháng → "07/2025". */
export function formatLabel(value: CellValue | undefined, kind: ColumnKind): string {
  if (value === null || value === undefined) return "—";
  return kind === "period" ? formatPeriod(value) : String(value);
}

/**
 * Xác định loại cột: KPI đã biết (glossary) → hậu tố `_pct` (dấu hiệu bổ sung) → kỳ tháng YYYYMM
 * → cột mã ID/năm (chữ) → dữ liệu là số → chữ.
 */
export function getColumnKind(
  column: string,
  rows: readonly Record<string, CellValue>[] = [],
): ColumnKind {
  const kpi = KPI_COLUMNS[column];
  if (kpi) return kpi.kind;
  if (column.endsWith("_pct")) return "pct";
  const sample = rows.find((r) => r[column] !== null && r[column] !== undefined)?.[column];
  if (isPeriodColumn(column, sample)) return "period";
  if (CODE_COLUMN.test(column)) return "text";
  if (typeof sample === "number") return "number";
  return "text";
}

/**
 * Ghi chú số dòng (US-07 AC4). Chỉ khi nhận ĐÚNG 1.000 dòng; không khẳng định kết quả đã bị cắt
 * vì chưa có cờ truncated (TODO(KT-07)).
 */
export function rowCountNote(rowCount: number): string | null {
  return rowCount === MAX_RESULT_ROWS ? "Đang hiển thị 1.000 dòng" : null;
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
    case "period":
      return formatPeriod(value);
    default:
      return String(value);
  }
}

/**
 * Mỗi dòng có giá trị riêng ở cột này (dùng được làm trục X / nhãn kỳ). BUG-04 (issue BE #36): BE chọn
 * cột `year` cho chuỗi theo tháng → 12 dòng cùng "2025" → biểu đồ và nhãn "Cao nhất" vô nghĩa.
 */
export function hasDistinctValues(rows: readonly Record<string, CellValue>[], column: string): boolean {
  return new Set(rows.map((r) => String(r[column] ?? ""))).size === rows.length;
}

/** Giá trị số cho biểu đồ Recharts (chuỗi Decimal → number; không chuyển được → null). */
export function toChartNumber(value: CellValue | undefined): number | null {
  if (typeof value === "number" || typeof value === "string") return toNumber(value);
  return null;
}

/** Căn phải cho cột số. */
export function isNumericKind(kind: ColumnKind): boolean {
  return kind !== "text" && kind !== "period";
}
