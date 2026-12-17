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
  // FE #17 (E2E vòng 2): tên cột thô Agent đặt khi chạy thật.
  quantity_sold: { metric: "M06", label: "Số sản phẩm bán ra", kind: "number" },
  session_count: { metric: "M26", label: "Số phiên truy cập", kind: "number" },
  // FE #17: alias tiếng Việt không dấu mà 41 ví dụ few-shot (BE seeds/few_shot_examples.json, BE #48) dạy Agent dùng.
  doanh_thu_thuan_usd: { metric: "M01", label: "Doanh thu thuần (USD)", kind: "money" },
  doanh_thu_thuan: { metric: "M01", label: "Doanh thu thuần (USD)", kind: "money" },
  gmv_usd: { metric: "M02", label: "GMV (USD)", kind: "money" },
  doanh_thu_hoan_tat_usd: { metric: "M03", label: "Doanh thu đã hoàn tất (USD)", kind: "money" },
  so_don_hang: { metric: "M04", label: "Số đơn hàng", kind: "number" },
  so_don: { metric: "M04", label: "Số đơn hàng", kind: "number" },
  so_don_hop_le: { metric: "M05", label: "Số đơn hợp lệ", kind: "number" },
  so_san_pham_ban_ra: { metric: "M06", label: "Số sản phẩm bán ra", kind: "number" },
  aov_usd: { metric: "M07", label: "Giá trị đơn hàng trung bình (USD)", kind: "money" },
  gia_ban_tb_usd: { metric: "M08", label: "Giá bán trung bình mỗi sản phẩm (USD)", kind: "money" },
  ty_le_huy_pct: { metric: "M09", label: "Tỷ lệ hủy đơn (%)", kind: "pct" },
  ty_le_hoan_tra_pct: { metric: "M10", label: "Tỷ lệ hoàn trả (%)", kind: "pct" },
  gia_tri_ton_usd: { metric: "M17", label: "Giá trị tồn kho theo giá niêm yết (USD)", kind: "money" },
  tuoi_ton_kho_tb: { metric: "M18", label: "Tuổi tồn kho trung bình (ngày)", kind: "number" },
  so_ngay_ban_tb: { metric: "M19", label: "Số ngày bán được hàng trung bình", kind: "number" },
  so_ngay_giao_tb: { metric: "M20", label: "Thời gian giao hàng trung bình (ngày)", kind: "number" },
  so_ngay_xu_ly_tb: { metric: "M21", label: "Thời gian xử lý đơn trung bình (ngày)", kind: "number" },
  khach_hang_moi: { metric: "M23", label: "Khách hàng mới", kind: "number" },
  khach_hang_moi_quy_truoc: { metric: "M23", label: "Khách hàng mới quý trước", kind: "number" },
  so_khach_mua: { metric: "M24", label: "Khách hàng mua hàng", kind: "number" },
  so_khach_mua_hang: { metric: "M24", label: "Khách hàng mua hàng", kind: "number" },
  doanh_thu_moi_khach_usd: { metric: "M25", label: "Doanh thu trung bình mỗi khách (USD)", kind: "money" },
  so_phien: { metric: "M26", label: "Số phiên truy cập", kind: "number" },
  ty_le_chuyen_doi_pct: { metric: "M27", label: "Tỷ lệ chuyển đổi phiên (%)", kind: "pct" },
  phien_trang_chu: { metric: "M28", label: "Phiên xem trang chủ", kind: "number" },
  phien_nganh_hang: { metric: "M28", label: "Phiên xem ngành hàng", kind: "number" },
  phien_san_pham: { metric: "M28", label: "Phiên xem sản phẩm", kind: "number" },
  phien_xem_san_pham: { metric: "M28", label: "Phiên xem sản phẩm", kind: "number" },
  phien_gio_hang: { metric: "M28", label: "Phiên thêm giỏ", kind: "number" },
  phien_them_gio: { metric: "M28", label: "Phiên thêm giỏ", kind: "number" },
  phien_mua_hang: { metric: "M28", label: "Phiên mua hàng", kind: "number" },
  ty_le_xem_sang_gio_pct: { metric: "M28", label: "Tỷ lệ từ xem sản phẩm sang thêm giỏ (%)", kind: "pct" },
  ty_le_bo_gio_pct: { metric: "M29", label: "Tỷ lệ bỏ giỏ hàng (%)", kind: "pct" },
};

/** Cột so sánh không phải KPI riêng (vẫn suy loại theo hậu tố / dữ liệu). */
const MEASURE_LABELS: Record<string, string> = {
  thay_doi_pct: "Thay đổi (%)",
  chenh_lech_so_phien: "Chênh lệch số phiên",
  // L2 (UAT #62).
  so_luong_san_pham: "Số lượng sản phẩm",
  // L2 còn sót (QA kiểm lại #62): biến thể model tự đặt.
  so_san_pham: "Số sản phẩm",
  so_luong_san_pham_hien_co: "Số lượng sản phẩm hiện có",
};

/** Doanh thu theo từng năm khi so sánh 2 năm (few-shot FS27): `doanh_thu_2024_usd` → "Doanh thu thuần 2024 (USD)". */
const YEARLY_REVENUE = /^doanh_thu_(\d{4})_usd$/;

/** Nhãn cho cột chiều (dimension) hay gặp — không mang đơn vị. Không có → `humanizeColumn`. */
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
  // FE #17 (E2E vòng 2) + alias tiếng Việt của few-shot.
  created_ym: "Tháng",
  thang: "Tháng",
  nam: "Năm",
  quy: "Quý",
  kho: "Kho phân phối",
  nhom_tuoi: "Nhóm tuổi",
  ten_san_pham: "Sản phẩm",
  product_id: "Mã sản phẩm",
  hang: "Hạng",
  // L2 (UAT #62).
  danh_muc: "Danh mục",
};

/** Số dòng tối đa BE trả cho một kết quả. */
export const MAX_RESULT_ROWS = 1000;

/** Mã chỉ số glossary của cột (nếu là KPI đã biết). */
export function getColumnMetric(column: string): string | null {
  return KPI_COLUMNS[column]?.metric ?? null;
}

/**
 * Cột chưa có nhãn (model tự đặt tên, mỗi lần một khác): bỏ dấu gạch dưới, viết hoa chữ đầu,
 * `so_luong_san_pham_hien_co` → "So luong san pham hien co". Không có dấu nhưng không còn tên kỹ thuật.
 */
function humanizeColumn(column: string): string {
  const words = column.split("_").filter(Boolean).join(" ");
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : column;
}

export function getColumnLabel(column: string): string {
  const yearly = YEARLY_REVENUE.exec(column);
  if (yearly) return `Doanh thu thuần ${yearly[1]} (USD)`;
  return KPI_COLUMNS[column]?.label ?? DIMENSION_LABELS[column] ?? MEASURE_LABELS[column] ?? humanizeColumn(column);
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
  if (YEARLY_REVENUE.test(column)) return "money";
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
