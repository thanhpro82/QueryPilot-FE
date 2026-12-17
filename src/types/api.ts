/**
 * Kiểu dữ liệu FE theo hợp đồng `QueryPilot-BE/docs/api_spec.md` (nhánh develop).
 * Tên trường giữ nguyên snake_case như JSON của BE. Không tự thêm trường ngoài api_spec,
 * trừ chỗ có đánh dấu TODO(KT-xx) (khoảng trống đã ghi trong spec FE §10).
 */

// ---------------------------------------------------------------------------
// Xác thực
// ---------------------------------------------------------------------------

export type Role = "analyst" | "admin";

/** GET /auth/me → 200 */
export interface Me {
  id: string;
  email: string;
  role: Role;
  display_name?: string | null;
}

/** PATCH /auth/me → 200 Me */
export interface ProfilePatchRequest {
  display_name: string;
}

export interface LowStockCategory {
  category: string;
  low_stock_count: number;
  out_of_stock_count: number;
}

export interface LowStockItem {
  product_id: number;
  product_name: string;
  category: string;
  warehouse_name: string;
  stock_qty: number;
}

/** GET /alerts/low-stock → 200 */
export interface LowStockAlerts {
  threshold: number;
  total_low_stock_products: number;
  out_of_stock_products: number;
  top_categories: LowStockCategory[];
  sample_items: LowStockItem[];
  checked_at: string;
}

/** GET /healthz → 200 */
export interface HealthResponse {
  status: "ok";
}

// ---------------------------------------------------------------------------
// Lỗi
// ---------------------------------------------------------------------------

/**
 * Mã lỗi theo api_spec mục "Audit và lỗi" + mục "Duyệt, sửa SQL…".
 * TODO(KT-04): mục "Audit và lỗi" chưa liệt kê APPROVAL_REQUIRED, nhưng mục "Duyệt…"
 * mô tả 409 APPROVAL_REQUIRED → FE giữ cả hai. Chờ Vũ bổ sung vào danh sách mã lỗi.
 */
export type ErrorCode =
  | "UNAUTHENTICATED" // 401
  | "ACCESS_DENIED" // 403 (hoặc blocked trong snapshot)
  | "NOT_FOUND" // 404
  | "STALE_PLAN" // 409
  | "APPROVAL_REQUIRED" // 409
  | "INVALID_REQUEST" // 422
  | "COST_LIMIT" // 422 (hoặc blocked trong snapshot)
  | "RATE_LIMITED" // 429
  | "INTERNAL_ERROR" // 500 (hoặc failed trong snapshot)
  | "REVIEW_CONFLICT" // 409 duyệt mẫu: trạng thái đã đổi (BE #60)
  | "SERVICE_UNAVAILABLE"; // 503 duyệt mẫu: kho mẫu hoặc embedding chưa sẵn sàng (BE #60)

export const ERROR_CODES: readonly ErrorCode[] = [
  "UNAUTHENTICATED",
  "ACCESS_DENIED",
  "NOT_FOUND",
  "STALE_PLAN",
  "APPROVAL_REQUIRED",
  "INVALID_REQUEST",
  "COST_LIMIT",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "REVIEW_CONFLICT",
  "SERVICE_UNAVAILABLE",
];

export interface ApiErrorDetail {
  code: ErrorCode;
  message: string;
}

/** Thân lỗi HTTP: {"error":{"code":"ACCESS_DENIED","message":"…"}} */
export interface ErrorBody {
  error: ApiErrorDetail;
}

// ---------------------------------------------------------------------------
// Lượt hỏi (query) và snapshot
// ---------------------------------------------------------------------------

export type QueryStatus =
  | "analyzing"
  | "generating_sql"
  | "clarification"
  | "ready"
  | "awaiting_approval"
  | "executing"
  | "completed"
  | "cancelled"
  | "blocked"
  | "failed";

export const QUERY_STATUSES: readonly QueryStatus[] = [
  "analyzing",
  "generating_sql",
  "clarification",
  "ready",
  "awaiting_approval",
  "executing",
  "completed",
  "cancelled",
  "blocked",
  "failed",
];

/** api_spec mục "SSE và retry": server đóng stream ở các trạng thái này. */
export const STREAM_END_STATUSES: readonly QueryStatus[] = [
  "ready",
  "awaiting_approval",
  "clarification",
  "cancelled",
  "blocked",
  "failed",
  "completed",
];

/** Trạng thái kết thúc hẳn lượt hỏi (không còn hành động nào trên lượt này). */
export const FINAL_STATUSES: readonly QueryStatus[] = [
  "completed",
  "cancelled",
  "blocked",
  "failed",
];

/** Giá trị một ô: chuỗi / số hữu hạn / boolean / null. Decimal và số nguyên lớn là chuỗi. */
export type CellValue = string | number | boolean | null;

export type ChartType = "bar" | "line";

/** x, y trỏ đến tên cột có trong `columns`. */
export interface ChartSpec {
  type: ChartType;
  x: string;
  y: string;
}

/**
 * TODO(KT-07): Vũ đề xuất BE bổ sung metadata cột và cờ truncated nhưng chưa đặt tên → FE không thêm trường.
 * Tạm thời nhãn/đơn vị lấy theo business_glossary (lib/columns.ts); đủ 1.000 dòng chỉ ghi "Đang hiển thị 1.000 dòng".
 */
export interface QueryResult {
  /** Tên cột theo thứ tự hiển thị. */
  columns: string[];
  /** Mỗi dòng là object theo tên cột. Dữ liệu trống → []. */
  rows: Record<string, CellValue>[];
  /** null khi không vẽ biểu đồ (gồm cả dữ liệu trống). */
  chart_spec: ChartSpec | null;
  insight: string;
}

/** Trường chung của mọi snapshot. */
interface SnapshotBase {
  query_id: string;
  conversation_id: string;
  question: string;
}

/**
 * analyzing, generating_sql, executing, cancelled: chỉ có trường chung.
 * TODO(KT-05): `cancelled` chưa có lý do (hết hạn hay bị hủy) — chờ BE #18 đặt tên trường; FE không tự thêm.
 */
export interface ProgressSnapshot extends SnapshotBase {
  status: "analyzing" | "generating_sql" | "executing" | "cancelled";
}

export interface ClarificationSnapshot extends SnapshotBase {
  status: "clarification";
  clarification_question: string;
  // KT-01 (BE #18 chốt 08/12): không có trường gợi ý riêng — 1–2 câu + 2–3 phương án nằm trong
  // `clarification_question`, FE hiển thị nguyên văn; chip kỳ báo cáo chỉ hiện khi câu làm rõ hỏi về kỳ
  // (lib/turn-ui.ts `isPeriodClarification`). Tách gợi ý thành trường riêng là đề xuất sau demo.
}

/** ready, awaiting_approval: có SQL preview, version, ước tính byte. */
export interface PreviewSnapshot extends SnapshotBase {
  status: "ready" | "awaiting_approval";
  sql: string;
  /** Số nguyên từ 1, tăng sau mỗi lần revise. */
  version: number;
  /** Số byte ước tính từ dry-run (số nguyên không âm). */
  estimated_bytes: number;
  requires_approval: boolean;
}

export interface CompletedSnapshot extends SnapshotBase {
  status: "completed";
  sql: string;
  version: number;
  estimated_bytes: number;
  result: QueryResult;
}

/** blocked (chính sách) hoặc failed (dịch vụ): thêm `error` cùng định dạng lỗi HTTP. */
export interface ErrorSnapshot extends SnapshotBase {
  status: "blocked" | "failed";
  error: ApiErrorDetail;
  /**
   * TODO(KT-03): ĐỀ XUẤT BE (Vũ 06/12), chưa có trong api_spec. `blocked` COST_LIMIT kèm số byte ước tính
   * và trần áp dụng cho chính lượt đó (US-15). FE luôn hiện `error.message`; chỉ hiện số liệu khi trường có giá trị.
   */
  estimated_bytes?: number;
  /** TODO(KT-03): đề xuất BE — trần quét áp dụng cho lượt này (byte). Mặc định 200 MiB nhưng Admin đổi được. */
  max_bytes_billed?: number;
}

/** Union phân biệt theo `status` — dùng `switch (snapshot.status)` để thu hẹp kiểu. */
export type Snapshot =
  | ProgressSnapshot
  | ClarificationSnapshot
  | PreviewSnapshot
  | CompletedSnapshot
  | ErrorSnapshot;

// ---------------------------------------------------------------------------
// Request / response các endpoint query
// ---------------------------------------------------------------------------

/** POST /query/plan — bỏ conversation_id ở lượt đầu. */
export interface PlanRequest {
  question: string;
  conversation_id?: string;
}

/** POST /query/plan → 202 */
export interface PlanResponse {
  query_id: string;
  conversation_id: string;
  status: "analyzing";
}

/** POST /query/{query_id}/revise → 202 snapshot analyzing */
export interface ReviseRequest {
  version: number;
  sql: string;
}

/**
 * POST /query/execute → 202 snapshot executing (200 nếu đã hoàn thành).
 * Luôn gửi đủ 3 trường (quyết định của Vũ khi review PR #17).
 * ready: approved có thể false; awaiting_approval: bắt buộc true (false → 409 APPROVAL_REQUIRED).
 */
export interface ExecuteRequest {
  query_id: string;
  version: number;
  approved: boolean;
}

/** POST /query/{query_id}/cancel → 200 snapshot cancelled (khi ready hoặc awaiting_approval). */
export interface CancelRequest {
  version: number;
}

// ---------------------------------------------------------------------------
// Hội thoại và đánh giá
// ---------------------------------------------------------------------------

export interface ConversationSummary {
  id: string;
  title: string;
}

/** GET /conversations → 200 (chỉ phiên của user) */
export interface ConversationList {
  items: ConversationSummary[];
}

/** GET /conversations/{id} → 200; turns là snapshot theo thứ tự thời gian. */
export interface Conversation {
  id: string;
  turns: Snapshot[];
  // TODO(KT-09): turns chưa có `rating` → FE chỉ giữ 👍/👎 trong bộ nhớ SAU KHI POST /feedback trả 204;
  // tải lại trang coi là chưa biết. Khôi phục từ lịch sử cần mở rộng hợp đồng turns.
}

export type FeedbackRating = "up" | "down";

/** POST /feedback → 204; upsert theo user và query đã hoàn thành. */
export interface FeedbackRequest {
  query_id: string;
  rating: FeedbackRating;
}

// ---------------------------------------------------------------------------
// Admin: nhật ký, schema, cấu hình
// ---------------------------------------------------------------------------

export interface QueryStepMetric {
  step: "planner" | "rag" | "sql_generation" | "sql_repair" | "estimate"
    | "revise" | "execute" | "recover" | "insight";
  elapsed_ms: number;
  gateway_calls: number;
  usage_calls: number;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  cached_tokens: number | null;
}

/** GET /logs, including legacy entries without telemetry. */
export interface LogItem {
  step_metrics?: QueryStepMetric[];
  query_id: string;
  conversation_id: string;
  user_id: string;
  /** BE #40: email người hỏi; null nếu không tra được. */
  user_email: string | null;
  role: Role;
  /** Đã lọc nội dung nhạy cảm phía BE. */
  question: string;
  /** Đã lọc nội dung nhạy cảm; null nếu chưa sinh SQL (ví dụ bị chặn trước dry-run). */
  sql: string | null;
  version: number | null;
  estimated_bytes: number | null;
  processed_bytes: number | null;
  status: QueryStatus;
  /** user_id người duyệt; null với lượt chạy thẳng hoặc chưa duyệt. */
  approved_by: string | null;
  /** BE #40: email người duyệt; null nếu chưa duyệt hoặc không tra được. */
  approved_by_email: string | null;
  job_id: string | null;
  error_code: ErrorCode | null;
  /** UTC ISO 8601 */
  created_at: string;
}

/** BE #40: lọc phía server. from/to là YYYY-MM-DD theo giờ Việt Nam, to tính trọn ngày. */
export interface LogQuery {
  from?: string;
  to?: string;
  user_id?: string;
}

/** BE #41: một tài khoản trong GET /admin/users. */
export interface AdminUser {
  id: string;
  email: string | null;
  display_name?: string | null;
  role: Role | null;
  created_at: string | null;
  last_sign_in_at: string | null;
}

export interface AdminUserList {
  items: AdminUser[];
}

/** POST /admin/users → 201 AdminUser. Mật khẩu ≥ 8 ký tự; email trùng → 422. */
export interface CreateUserRequest {
  email: string;
  password: string;
  role: Role;
  display_name?: string;
}

/** GET /logs?cursor= → 200; tối đa 50 dòng/trang, mới nhất trước. */
export interface LogPage {
  items: LogItem[];
  next_cursor: string | null;
}

/** Một bản ghi GET /admin/schema. Bản ghi mô tả bảng có column_name = null. */
export interface AdminSchemaItem {
  /** Chuỗi do server cấp, ví dụ "orders.status". */
  id: string;
  table_name: string;
  column_name: string | null;
  business_name_vi: string;
  description_vi: string;
  sample_values: string[];
  is_allowed: boolean;
  updated_by: string | null;
  updated_at: string | null;
}

export interface AdminSchemaList {
  items: AdminSchemaItem[];
}

/** PATCH /admin/schema — bắt buộc id + ít nhất một trường thay đổi. */
export interface AdminSchemaPatch {
  id: string;
  business_name_vi?: string;
  description_vi?: string;
  sample_values?: string[];
  is_allowed?: boolean;
}

/** GET /admin/settings → 200. Đơn vị byte (số nguyên dương). */
export interface AdminSettings {
  hitl_threshold_bytes: number;
  max_bytes_billed: number;
  /** Mặc định 3 (O-03, Vũ xác nhận 06/12); sắp hết hàng khi tồn kho < ngưỡng. TODO(KT-06): ví dụ settings ở BE còn ghi 10. */
  low_stock_threshold: number;
}

/** PATCH /admin/settings — một hoặc nhiều trường; BE kiểm tra hitl ≤ max sau khi ghép. */
export type AdminSettingsPatch = Partial<AdminSettings>;

// ---------------------------------------------------------------------------
// Duyệt ví dụ SQL từ phản hồi 👍 (BE #60, FE #16) — api_spec.md "Duyệt ví dụ SQL từ phản hồi"
// ---------------------------------------------------------------------------

/** Trạng thái một mẫu. GET chỉ lọc được pending, approved, disabled; rejected chỉ xuất hiện trong phản hồi reject. */
export type FewShotStatus = "pending" | "approved" | "rejected" | "disabled";
export type FewShotListStatus = Exclude<FewShotStatus, "rejected">;
/** curated = mẫu soạn sẵn, feedback = từ lượt 👍, admin = dữ liệu cũ. */
export type FewShotSource = "curated" | "feedback" | "admin";

export interface FewShotSimilar {
  question_vi: string;
  /** Cosine trong [-1, 1], chỉ để tham khảo. */
  score: number;
}

export interface FewShotItem {
  id: string;
  original_question: string | null;
  question_vi: string;
  sql_query: string;
  source: FewShotSource;
  status: FewShotStatus;
  is_verified: boolean;
  created_by_email: string | null;
  /** Người gửi đã rút lượt 👍; không tự tắt mẫu đã duyệt. */
  feedback_withdrawn: boolean;
  similar_example: FewShotSimilar | null;
  /** Tối đa 3 dòng đã lọc cột nhạy cảm, có thể rỗng. */
  sample_rows: Record<string, CellValue>[];
  approved_by: string | null;
  updated_at: string;
}

/** GET /admin/few-shot?status=&cursor= → tối đa 50 phần tử, mới nhất trước. */
export interface FewShotPage {
  items: FewShotItem[];
  next_cursor: string | null;
}
