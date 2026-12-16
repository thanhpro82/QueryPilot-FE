/**
 * Câu chữ và quy tắc dùng chung cho 3 trang Admin (B4, spec FE §7).
 * Chỉ dùng trường có trong api_spec (LogItem, AdminSchemaItem, AdminSettings); chỗ xử lý tạm có TODO(KT-xx).
 */

import { isApiError } from "@/lib/api";
import { bytesToMib, mibToBytes } from "@/lib/format";
import { normalizeText } from "@/lib/text";
import {
  ERROR_CODES,
  type AdminSchemaItem,
  type AdminSchemaPatch,
  type AdminSettings,
  type AdminSettingsPatch,
  type ErrorCode,
  type LogItem,
  type QueryStatus,
  type Role,
} from "@/types/api";

// ---------------------------------------------------------------------------
// Nhãn tiếng Việt
// ---------------------------------------------------------------------------

/** Nhãn ngắn của 10 trạng thái một lượt hỏi (dùng trong bảng và bộ lọc Nhật ký). */
export const STATUS_LABEL_VI: Record<QueryStatus, string> = {
  analyzing: "Đang phân tích",
  generating_sql: "Đang tạo SQL",
  clarification: "Chờ làm rõ",
  ready: "Sẵn sàng chạy",
  awaiting_approval: "Chờ duyệt",
  executing: "Đang chạy",
  completed: "Hoàn thành",
  // KT-05: không suy ra nguyên nhân (người dùng hủy hay hết hạn duyệt).
  cancelled: "Đã hủy / hết hạn",
  blocked: "Bị chặn",
  failed: "Lỗi hệ thống",
};

/**
 * Nhãn tiếng Việt của mã lỗi. Trang Nhật ký hiện nhãn kèm mã gốc dạng nhỏ
 * (Hân chốt 08/12: Nhật ký là công cụ kiểm toán của Admin, US-18 AC1 yêu cầu "mã lỗi";
 * NFR-04 áp cho người dùng nghiệp vụ ở màn hỏi đáp).
 */
export const ERROR_LABEL_VI: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Chưa đăng nhập",
  ACCESS_DENIED: "Không có quyền / vi phạm chính sách",
  NOT_FOUND: "Không tìm thấy",
  STALE_PLAN: "Phiên bản SQL đã cũ",
  APPROVAL_REQUIRED: "Cần xác nhận trước khi chạy",
  INVALID_REQUEST: "Yêu cầu không hợp lệ",
  COST_LIMIT: "Vượt trần chi phí",
  RATE_LIMITED: "Gửi quá nhanh",
  INTERNAL_ERROR: "Lỗi hệ thống",
  REVIEW_CONFLICT: "Trạng thái mẫu đã đổi",
  SERVICE_UNAVAILABLE: "Dịch vụ chưa sẵn sàng",
};

/** Mã lạ (BE trả mã chưa có trong api_spec) → "Lỗi khác", vẫn hiện mã gốc ở dạng nhỏ. */
export function errorLabelVi(code: string): string {
  return (ERROR_CODES as readonly string[]).includes(code) ? ERROR_LABEL_VI[code as ErrorCode] : "Lỗi khác";
}

export const ROLE_LABEL_VI: Record<Role, string> = {
  analyst: "Analyst",
  admin: "Admin",
};

/** Vai trò lạ (không phải analyst/admin) → hiện nguyên văn. */
export function roleLabelVi(role: string): string {
  return role === "analyst" || role === "admin" ? ROLE_LABEL_VI[role] : role;
}

// ---------------------------------------------------------------------------
// Thời gian
// ---------------------------------------------------------------------------

/** Tooltip UTC: "2026-12-06T10:00:00Z" → "2026-12-06 10:00:00 UTC". Chuỗi lỗi → nguyên văn. */
export function formatUtc(iso: string | null | undefined): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

// ---------------------------------------------------------------------------
// Lỗi API ở trang Admin
// ---------------------------------------------------------------------------

/**
 * Câu lỗi tiếng Việt cho thao tác ở trang Admin (không hiện mã lỗi).
 * 403/404/422: hiện error.message do BE trả (spec §4 quyết định 4; api_spec: 422 kèm message tiếng Việt).
 * Không dùng describeActionError của B3 vì 404 ở đó là "Không tìm thấy hội thoại".
 */
export function describeAdminError(error: unknown): string {
  if (!isApiError(error)) return "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại.";
  switch (error.status) {
    case 0:
      return "Không kết nối được máy chủ, vui lòng thử lại.";
    case 401:
      return "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.";
    case 403:
      return error.message || "Bạn không có quyền thực hiện thao tác này.";
    case 404:
      return error.message || "Không tìm thấy dữ liệu cần cập nhật.";
    case 409:
      return error.message || "Dữ liệu đã thay đổi, vui lòng tải lại.";
    case 422:
      return error.message || "Dữ liệu gửi lên không hợp lệ.";
    case 429:
      return error.retryAfter !== undefined
        ? `Bạn đang gửi quá nhanh, vui lòng thử lại sau ${error.retryAfter} giây.`
        : "Bạn đang gửi quá nhanh, vui lòng thử lại sau.";
    case 503:
      return error.message || "Dịch vụ tạm thời chưa sẵn sàng, vui lòng thử lại sau.";
    default:
      return "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại.";
  }
}

// ---------------------------------------------------------------------------
// Nhật ký: lọc trên dữ liệu đã tải (G-03) và thẻ số liệu (G-04)
// ---------------------------------------------------------------------------

export type LogStatusFilter = QueryStatus | "all";
export type LogRoleFilter = Role | "all";

export interface LogFilter {
  keyword: string;
  status: LogStatusFilter;
  role: LogRoleFilter;
}

export const EMPTY_LOG_FILTER: LogFilter = { keyword: "", status: "all", role: "all" };

export function isLogFilterActive(filter: LogFilter): boolean {
  return filter.keyword.trim() !== "" || filter.status !== "all" || filter.role !== "all";
}

/** Từ khóa tìm trên câu hỏi, SQL, email và mã người hỏi/người duyệt, mã lượt, mã hội thoại, mã job (không phân biệt dấu/hoa thường). */
export function filterLogs(items: readonly LogItem[], filter: LogFilter): LogItem[] {
  const keyword = normalizeText(filter.keyword);
  return items.filter((item) => {
    if (filter.status !== "all" && item.status !== filter.status) return false;
    if (filter.role !== "all" && item.role !== filter.role) return false;
    if (keyword === "") return true;
    const haystack = [
      item.question,
      item.sql,
      item.user_id,
      item.user_email,
      item.approved_by,
      item.approved_by_email,
      item.query_id,
      item.conversation_id,
      item.job_id,
    ]
      .filter((v): v is string => typeof v === "string")
      .map(normalizeText)
      .join("\n");
    return haystack.includes(keyword);
  });
}

export interface LogSummary {
  /** Số dòng đã tải. */
  total: number;
  /** Tổng processed_bytes (bỏ null). */
  processedBytes: number;
  /** status = awaiting_approval HOẶC approved_by ≠ null (Hân chốt 08/12, KT-16). */
  needApproval: number;
  /** Trong đó: đang chờ duyệt. */
  awaitingApproval: number;
  /** Trong đó: đã có người duyệt. */
  approved: number;
  blocked: number;
  failed: number;
}

/**
 * Thẻ số liệu tính trên MỌI dòng đã tải, không theo bộ lọc (G-04).
 * "Cần duyệt": api_spec ghi "lượt chạy thẳng có approved_by=null" → đếm awaiting_approval hoặc approved_by ≠ null.
 * KT-16 ✅ (PR #8) – hạn chế đã biết: lượt cần duyệt nhưng bị hủy/hết hạn trước khi duyệt không có dấu hiệu
 * trong log → chưa đếm được.
 * KT-17 ✅ (PR #8): mỗi query_id 1 dòng đại diện mới nhất → đếm theo dòng = đếm theo lượt.
 */
export function summarizeLogs(items: readonly LogItem[]): LogSummary {
  const summary: LogSummary = {
    total: items.length,
    processedBytes: 0,
    needApproval: 0,
    awaitingApproval: 0,
    approved: 0,
    blocked: 0,
    failed: 0,
  };
  for (const item of items) {
    if (typeof item.processed_bytes === "number" && Number.isFinite(item.processed_bytes)) {
      summary.processedBytes += item.processed_bytes;
    }
    const awaiting = item.status === "awaiting_approval";
    const approved = item.approved_by !== null && item.approved_by !== "";
    if (awaiting) summary.awaitingApproval += 1;
    if (approved) summary.approved += 1;
    if (awaiting || approved) summary.needApproval += 1;
    if (item.status === "blocked") summary.blocked += 1;
    if (item.status === "failed") summary.failed += 1;
  }
  return summary;
}

/** Khóa React cho một dòng log (KT-17 ✅: query_id không lặp; giữ thêm version/created_at/vị trí cho chắc). */
export function logRowKey(item: LogItem, index: number): string {
  return `${item.query_id}|${item.version ?? "-"}|${item.created_at}|${index}`;
}

// ---------------------------------------------------------------------------
// Schema (US-21, US-22)
// ---------------------------------------------------------------------------

/**
 * Gợi ý cột bị chính sách máy chủ khóa: QC-09 (business_glossary) + giá vốn (Q-01, data_model).
 * KT-18 ✅ (PR #8): AdminSchemaItem chưa có cờ "khóa theo chính sách" → FE chỉ gắn nhãn, KHÔNG khóa công tắc;
 * quyết định cuối là 403 ACCESS_DENIED của BE.
 */
const QC09_COLUMN_IDS: ReadonlySet<string> = new Set([
  "users.first_name",
  "users.last_name",
  "users.email",
  "users.street_address",
  "users.postal_code",
  "users.latitude",
  "users.longitude",
  "events.ip_address",
]);
const COST_COLUMN_IDS: ReadonlySet<string> = new Set(["inventory_items.cost", "products.cost"]);

export type SensitiveKind = "pii" | "cost";

/** Nhận theo table_name + column_name (không dựa vào dạng id do server cấp). */
export function sensitiveKind(item: AdminSchemaItem): SensitiveKind | null {
  if (item.column_name === null) return null;
  const key = `${item.table_name}.${item.column_name}`;
  if (QC09_COLUMN_IDS.has(key)) return "pii";
  if (COST_COLUMN_IDS.has(key)) return "cost";
  return null;
}

export const SENSITIVE_LABEL_VI: Record<SensitiveKind, string> = {
  pii: "Nhạy cảm (QC-09)",
  cost: "Giá vốn (Q-01)",
};

export interface SchemaGroup {
  tableName: string;
  /** Bản ghi mô tả bảng (column_name = null); có thể thiếu nếu BE không trả. */
  table: AdminSchemaItem | null;
  columns: AdminSchemaItem[];
}

/** Nhóm theo table_name, giữ thứ tự BE trả. */
export function groupSchema(items: readonly AdminSchemaItem[]): SchemaGroup[] {
  const groups = new Map<string, SchemaGroup>();
  for (const item of items) {
    let group = groups.get(item.table_name);
    if (!group) {
      group = { tableName: item.table_name, table: null, columns: [] };
      groups.set(item.table_name, group);
    }
    if (item.column_name === null) group.table = item;
    else group.columns.push(item);
  }
  return [...groups.values()];
}

/** Ô "Giá trị mẫu": mỗi dòng một giá trị; bỏ khoảng trắng đầu/cuối và dòng trống. */
export function parseSampleValues(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((v) => v.trim())
    .filter((v) => v !== "");
}

export function sampleValuesToText(values: readonly string[]): string {
  return values.join("\n");
}

export interface SchemaDraft {
  business_name_vi: string;
  description_vi: string;
  /** Chuỗi trong ô nhập (mỗi dòng một giá trị). */
  samplesText: string;
}

export function schemaDraftFrom(item: AdminSchemaItem): SchemaDraft {
  return {
    business_name_vi: item.business_name_vi,
    description_vi: item.description_vi,
    samplesText: sampleValuesToText(item.sample_values),
  };
}

/**
 * PATCH /admin/schema chỉ gửi id + trường đã đổi. Không có trường nào đổi → null (không gửi).
 * KT-19 ✅ (PR #8): chưa có giới hạn độ dài / cho phép rỗng → FE không chặn, dựa 422 + message tiếng Việt của BE.
 */
export function buildSchemaPatch(item: AdminSchemaItem, draft: SchemaDraft, includeSamples: boolean): AdminSchemaPatch | null {
  const patch: AdminSchemaPatch = { id: item.id };
  let changed = false;
  if (draft.business_name_vi !== item.business_name_vi) {
    patch.business_name_vi = draft.business_name_vi;
    changed = true;
  }
  if (draft.description_vi !== item.description_vi) {
    patch.description_vi = draft.description_vi;
    changed = true;
  }
  if (includeSamples) {
    const samples = parseSampleValues(draft.samplesText);
    const same = samples.length === item.sample_values.length && samples.every((v, i) => v === item.sample_values[i]);
    if (!same) {
      patch.sample_values = samples;
      changed = true;
    }
  }
  return changed ? patch : null;
}

// ---------------------------------------------------------------------------
// Cấu hình ngưỡng (US-23)
// ---------------------------------------------------------------------------

export type SettingsField = keyof AdminSettings;

/** Giá trị đang gõ trong form (chuỗi): 2 ô byte nhập theo MiB, ô tồn kho theo đơn vị sản phẩm. */
export type SettingsInput = Record<SettingsField, string>;

export const SETTINGS_FIELDS: readonly SettingsField[] = ["hitl_threshold_bytes", "max_bytes_billed", "low_stock_threshold"];

/** byte → chuỗi MiB để điền sẵn (dấu thập phân ","; tối đa 6 chữ số, bỏ số 0 thừa). */
export function mibInputFromBytes(bytes: number): string {
  const mib = bytesToMib(bytes);
  if (Number.isInteger(mib)) return String(mib);
  return mib.toFixed(6).replace(/0+$/, "").replace(".", ",");
}

export function settingsInputFrom(settings: AdminSettings): SettingsInput {
  return {
    hitl_threshold_bytes: mibInputFromBytes(settings.hitl_threshold_bytes),
    max_bytes_billed: mibInputFromBytes(settings.max_bytes_billed),
    low_stock_threshold: String(settings.low_stock_threshold),
  };
}

const DECIMAL = /^\d+([.,]\d+)?$/;
const INTEGER = /^\d+$/;

/** Ô MiB → số byte nguyên dương; không hợp lệ → null. Chấp nhận "," hoặc "." làm dấu thập phân. */
export function parseMibToBytes(text: string): number | null {
  const trimmed = text.trim();
  if (!DECIMAL.test(trimmed)) return null;
  const mib = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(mib) || mib <= 0) return null;
  const bytes = mibToBytes(mib);
  return Number.isSafeInteger(bytes) && bytes > 0 ? bytes : null;
}

/** Ô tồn kho → số nguyên dương; không hợp lệ → null. */
export function parsePositiveInt(text: string): number | null {
  const trimmed = text.trim();
  if (!INTEGER.test(trimmed)) return null;
  const n = Number(trimmed);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export const SETTINGS_LABEL_VI: Record<SettingsField, string> = {
  hitl_threshold_bytes: "Ngưỡng cần duyệt",
  max_bytes_billed: "Trần dung lượng quét",
  low_stock_threshold: "Ngưỡng sắp hết hàng",
};

export type SettingsErrors = Partial<Record<SettingsField | "form", string>>;

export interface SettingsValidation {
  errors: SettingsErrors;
  /** null khi có lỗi hoặc không có trường nào đổi. */
  patch: AdminSettingsPatch | null;
  /** Số trường đã đổi so với giá trị đang lưu. */
  changed: number;
}

/**
 * Kiểm tra ở FE trước khi gửi PATCH /admin/settings (US-23 AC2): số nguyên dương (byte sau khi đổi từ MiB),
 * ngưỡng duyệt ≤ trần trên cấu hình SAU KHI GHÉP (giống BE). Chỉ đưa vào patch trường đã đổi
 * (đổi = chuỗi đang gõ khác chuỗi điền sẵn, tránh gửi nhầm do làm tròn MiB).
 * KT-19 ✅ (PR #8): chưa có giới hạn trên → FE không chặn, BE trả 422 thì hiện message tiếng Việt.
 */
export function validateSettings(current: AdminSettings, initial: SettingsInput, input: SettingsInput): SettingsValidation {
  const errors: SettingsErrors = {};
  const patch: AdminSettingsPatch = {};
  let changed = 0;

  for (const field of SETTINGS_FIELDS) {
    if (input[field].trim() === initial[field].trim()) continue;
    changed += 1;
    const label = SETTINGS_LABEL_VI[field];
    if (input[field].trim() === "") {
      errors[field] = `Vui lòng nhập ${label.toLowerCase()}.`;
      continue;
    }
    if (field === "low_stock_threshold") {
      const n = parsePositiveInt(input[field]);
      if (n === null) errors[field] = `${label} phải là số nguyên dương (đơn vị sản phẩm).`;
      else patch[field] = n;
    } else {
      const bytes = parseMibToBytes(input[field]);
      if (bytes === null) errors[field] = `${label} phải là số MiB lớn hơn 0.`;
      else patch[field] = bytes;
    }
  }

  if (Object.keys(errors).length === 0 && changed > 0) {
    const merged: AdminSettings = { ...current, ...patch };
    if (merged.hitl_threshold_bytes > merged.max_bytes_billed) {
      errors.form = "Ngưỡng cần duyệt phải nhỏ hơn hoặc bằng trần dung lượng quét.";
    }
  }

  const ok = Object.keys(errors).length === 0 && changed > 0 && Object.keys(patch).length > 0;
  return { errors, patch: ok ? patch : null, changed };
}
