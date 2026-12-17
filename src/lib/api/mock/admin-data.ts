/**
 * Dữ liệu mock cho trang Admin (file 09 mục 4, spec FE §7, §9):
 * - ≥ 120 dòng nhật ký (thử phân trang 50 dòng + next_cursor),
 * - schema 7 bảng theo data_model.md; cột QC-09 và giá vốn `is_allowed=false`, không bật được,
 * - settings 52428800 / 209715200 / 3.
 */

import {
  DEFAULT_HITL_THRESHOLD_BYTES,
  DEFAULT_LOW_STOCK_THRESHOLD,
  DEFAULT_MAX_BYTES_BILLED,
} from "@/lib/config";
import type { AdminSchemaItem, AdminSettings, ErrorCode, LogItem, QueryStatus, Role } from "@/types/api";
import { BYTES_A, BYTES_B, BYTES_B_REV, BYTES_C, MOCK_SCENARIOS, SQL_B_REVISED } from "./scenarios";
import { MOCK_USERS } from "./control";

// ---------------------------------------------------------------------------
// Cấu hình ngưỡng
// ---------------------------------------------------------------------------

export function createDefaultSettings(): AdminSettings {
  return {
    hitl_threshold_bytes: DEFAULT_HITL_THRESHOLD_BYTES,
    max_bytes_billed: DEFAULT_MAX_BYTES_BILLED,
    // TODO(KT-06): O-03 chốt 3; api_spec.md còn ghi 10.
    low_stock_threshold: DEFAULT_LOW_STOCK_THRESHOLD,
  };
}

// ---------------------------------------------------------------------------
// Schema
// ---------------------------------------------------------------------------

/**
 * Cột không được bật theo chính sách (safety_and_hitl.md, QC-09, Q-01):
 * thông tin định danh/địa chỉ/email/IP và giá vốn. PATCH is_allowed=true → 403.
 */
export const PROTECTED_COLUMN_IDS: ReadonlySet<string> = new Set([
  "users.first_name",
  "users.last_name",
  "users.email",
  "users.street_address",
  "users.postal_code",
  "users.latitude",
  "users.longitude",
  "events.ip_address",
  "inventory_items.cost",
  "products.cost",
]);

type ColumnDef = [column: string, nameVi: string, descriptionVi: string, samples: string[]];

const TABLES: Record<string, { nameVi: string; descriptionVi: string; columns: ColumnDef[] }> = {
  orders: {
    nameVi: "Đơn hàng",
    descriptionVi: "Thông tin chung của đơn hàng, không chứa cột giá tiền",
    columns: [
      ["order_id", "Mã đơn hàng", "Mã định danh duy nhất của đơn hàng", []],
      ["user_id", "Mã khách hàng", "Mã khách hàng đặt đơn", []],
      ["status", "Trạng thái đơn", "Trạng thái xử lý đơn hàng", ["Complete", "Processing", "Shipped", "Cancelled", "Returned"]],
      ["gender", "Giới tính", "Giới tính người đặt hàng", ["M", "F"]],
      ["created_at", "Thời điểm đặt", "Thời điểm khởi tạo đơn hàng (UTC)", []],
      ["created_ym", "Tháng đặt (YYYYMM)", "Khóa phân vùng theo tháng tạo đơn", ["202508"]],
      ["returned_at", "Thời điểm hoàn trả", "NULL nếu đơn không hoàn trả", []],
      ["shipped_at", "Thời điểm xuất kho", "NULL nếu đơn chưa giao hoặc đã hủy", []],
      ["delivered_at", "Thời điểm giao thành công", "Chỉ có giá trị khi đơn đã giao tới khách", []],
      ["num_of_item", "Số sản phẩm trong đơn", "Tổng số lượng sản phẩm trong đơn", ["1", "2"]],
    ],
  },
  order_items: {
    nameVi: "Chi tiết đơn hàng",
    descriptionVi: "Mỗi dòng là một sản phẩm đã đặt; nguồn chính để tính doanh thu",
    columns: [
      ["id", "Mã dòng chi tiết", "Mã định danh dòng chi tiết đơn hàng", []],
      ["order_id", "Mã đơn hàng", "Mã đơn hàng gốc", []],
      ["user_id", "Mã khách hàng", "Mã khách hàng mua sản phẩm", []],
      ["product_id", "Mã sản phẩm", "Liên kết sang bảng products", []],
      ["inventory_item_id", "Mã đơn vị tồn kho", "Đơn vị hàng tồn kho đã xuất bán", []],
      ["status", "Trạng thái dòng", "Trạng thái của từng dòng sản phẩm", ["Complete", "Shipped", "Returned"]],
      ["created_at", "Thời điểm ghi nhận", "Thời điểm ghi nhận dòng chi tiết (UTC)", []],
      ["created_ym", "Tháng phát sinh (YYYYMM)", "Khóa phân vùng theo tháng", ["202507", "202509"]],
      ["shipped_at", "Thời điểm xuất kho", "NULL nếu chưa xuất kho", []],
      ["delivered_at", "Thời điểm giao thành công", "Dùng tính thời gian giao hàng", []],
      ["returned_at", "Thời điểm hoàn trả", "Có giá trị khi status = 'Returned'", []],
      ["sale_price", "Giá bán (USD)", "Giá bán thực tế; cột chuẩn để tính doanh thu", ["59.99"]],
    ],
  },
  inventory_items: {
    nameVi: "Hàng tồn kho",
    descriptionVi: "Mỗi dòng là một đơn vị hàng hóa vật lý trong kho",
    columns: [
      ["id", "Mã đơn vị tồn kho", "Mã định danh đơn vị tồn kho", []],
      ["product_id", "Mã sản phẩm", "Liên kết sang products", []],
      ["created_at", "Thời điểm nhập kho", "Dùng tính tuổi tồn kho", []],
      ["created_ym", "Tháng nhập kho (YYYYMM)", "Khóa phân vùng theo tháng", ["202509"]],
      ["sold_at", "Thời điểm bán", "IS NULL nghĩa là hàng còn trong kho", []],
      ["cost", "Giá vốn (USD)", "Giá vốn nhập kho — bị chặn theo Q-01", []],
      ["product_category", "Danh mục", "Danh mục sản phẩm (lưu dư thừa)", ["Jeans", "Tops & Tees", "Sweaters"]],
      ["product_name", "Tên sản phẩm", "Tên sản phẩm (lưu dư thừa)", []],
      ["product_brand", "Thương hiệu", "Thương hiệu (lưu dư thừa)", ["Calvin Klein", "Carhartt"]],
      ["product_retail_price", "Giá niêm yết (USD)", "Giá bán lẻ niêm yết (lưu dư thừa)", []],
      ["product_department", "Ngành hàng", "Ngành hàng theo giới tính", ["Men", "Women"]],
      ["product_sku", "Mã SKU", "Mã quản lý sản phẩm", []],
      ["product_distribution_center_id", "Mã kho", "Trung tâm phân phối đang lưu giữ", ["1", "10"]],
    ],
  },
  products: {
    nameVi: "Sản phẩm",
    descriptionVi: "Danh mục mặt hàng thời trang",
    columns: [
      ["id", "Mã sản phẩm", "Mã định danh sản phẩm", []],
      ["cost", "Giá vốn chuẩn (USD)", "Giá vốn tiêu chuẩn — bị chặn theo Q-01", []],
      ["category", "Danh mục", "26 nhóm danh mục mặt hàng", ["Intimates", "Jeans", "Dresses"]],
      ["name", "Tên sản phẩm", "Tên thương mại đầy đủ", []],
      ["brand", "Thương hiệu", "Thương hiệu thời trang", []],
      ["retail_price", "Giá niêm yết (USD)", "Không dùng thay sale_price khi tính doanh thu", []],
      ["department", "Ngành hàng", "Ngành hàng theo đối tượng khách", ["Men", "Women"]],
      ["sku", "Mã SKU", "Mã định danh quản lý hàng hóa", []],
      ["distribution_center_id", "Mã kho phụ trách", "Kho phân phối phụ trách chính", ["1", "10"]],
    ],
  },
  distribution_centers: {
    nameVi: "Trung tâm phân phối",
    descriptionVi: "10 trung tâm phân phối tại Hoa Kỳ",
    columns: [
      ["id", "Mã kho", "Mã trung tâm phân phối", ["1", "10"]],
      ["name", "Tên kho", "Tên trung tâm phân phối kèm bang", ["Memphis TN", "Chicago IL", "Houston TX"]],
      ["latitude", "Vĩ độ kho", "Vĩ độ địa lý của kho", []],
      ["longitude", "Kinh độ kho", "Kinh độ địa lý của kho", []],
    ],
  },
  users: {
    nameVi: "Khách hàng",
    descriptionVi: "Hồ sơ nhân khẩu học và khu vực của khách hàng",
    columns: [
      ["id", "Mã khách hàng", "Mã định danh khách hàng", []],
      ["first_name", "Tên", "Thông tin định danh — bị chặn", []],
      ["last_name", "Họ", "Thông tin định danh — bị chặn", []],
      ["email", "Email", "Thông tin định danh — bị chặn", []],
      ["age", "Tuổi", "Độ tuổi khách hàng", ["25", "40"]],
      ["gender", "Giới tính", "Giới tính khách hàng", ["M", "F"]],
      ["state", "Bang/Tỉnh", "Bang hoặc tỉnh thành cư trú", ["California", "Texas"]],
      ["street_address", "Địa chỉ", "Địa chỉ cá nhân — bị chặn", []],
      ["postal_code", "Mã bưu chính", "Thông tin địa chỉ — bị chặn", []],
      ["city", "Thành phố", "Thành phố cư trú", []],
      ["country", "Quốc gia", "Quốc gia cư trú", ["China", "United States", "Brasil"]],
      ["latitude", "Vĩ độ", "Tọa độ khách hàng — bị chặn", []],
      ["longitude", "Kinh độ", "Tọa độ khách hàng — bị chặn", []],
      ["traffic_source", "Nguồn đăng ký", "Kênh thu hút khách đăng ký ban đầu", ["Search", "Organic", "Facebook"]],
      ["created_at", "Thời điểm đăng ký", "Thời điểm tạo tài khoản (UTC)", []],
      ["created_ym", "Tháng đăng ký (YYYYMM)", "Khóa phân vùng theo tháng", ["202509"]],
    ],
  },
  events: {
    nameVi: "Sự kiện web",
    descriptionVi: "Nhật ký hành vi người dùng trên web; bảng lớn nhất",
    columns: [
      ["id", "Mã sự kiện", "Mã định danh sự kiện", []],
      ["user_id", "Mã khách hàng", "NULL với khách vãng lai", []],
      ["sequence_number", "Thứ tự bước", "Thứ tự thao tác trong phiên", ["1", "2"]],
      ["session_id", "Mã phiên", "Dùng COUNT(DISTINCT) để tính số phiên", []],
      ["created_at", "Thời điểm sự kiện", "Thời điểm phát sinh (UTC)", []],
      ["created_ym", "Tháng phát sinh (YYYYMM)", "Nên luôn lọc để giảm dung lượng quét", ["202509"]],
      ["ip_address", "Địa chỉ IP", "Thông tin định danh — bị chặn", []],
      ["city", "Thành phố truy cập", "Thành phố ghi nhận khi truy cập", []],
      ["state", "Bang truy cập", "Bang/tỉnh ghi nhận khi truy cập", []],
      ["postal_code", "Mã bưu chính truy cập", "Mã vùng ghi nhận khi truy cập", []],
      ["browser", "Trình duyệt", "Trình duyệt người dùng", ["Chrome", "Safari", "Firefox"]],
      ["traffic_source", "Nguồn truy cập", "Nguồn dẫn lưu lượng của phiên", ["Adwords", "Email", "Organic"]],
      ["uri", "Đường dẫn trang", "Trang được mở", ["/cart", "/purchase"]],
      ["event_type", "Loại sự kiện", "Bước trong phễu mua sắm", ["home", "department", "product", "cart", "purchase"]],
    ],
  },
};

export function createSchemaItems(): AdminSchemaItem[] {
  const items: AdminSchemaItem[] = [];
  for (const [table, def] of Object.entries(TABLES)) {
    items.push({
      id: table,
      table_name: table,
      column_name: null,
      business_name_vi: def.nameVi,
      description_vi: def.descriptionVi,
      sample_values: [],
      is_allowed: true,
      updated_by: null,
      updated_at: null,
    });
    for (const [column, nameVi, descriptionVi, samples] of def.columns) {
      const id = `${table}.${column}`;
      items.push({
        id,
        table_name: table,
        column_name: column,
        business_name_vi: nameVi,
        description_vi: descriptionVi,
        sample_values: PROTECTED_COLUMN_IDS.has(id) ? [] : samples,
        is_allowed: !PROTECTED_COLUMN_IDS.has(id),
        updated_by: null,
        updated_at: null,
      });
    }
  }
  return items;
}

// ---------------------------------------------------------------------------
// Nhật ký truy vấn
// ---------------------------------------------------------------------------

export const MOCK_LOG_COUNT = 128;

interface LogTemplate {
  questionFrom: string;
  status: QueryStatus;
  sql: "scenario" | "revised" | null;
  version: number | null;
  estimated: number | null;
  processed: number | null;
  approved: boolean;
  job: boolean;
  errorCode: ErrorCode | null;
}

const LOG_TEMPLATES: LogTemplate[] = [
  { questionFrom: "A", status: "completed", sql: "scenario", version: 1, estimated: BYTES_A, processed: BYTES_A, approved: false, job: true, errorCode: null },
  { questionFrom: "TS", status: "completed", sql: "scenario", version: 1, estimated: 4_087_552, processed: 4_087_552, approved: false, job: true, errorCode: null },
  { questionFrom: "B", status: "completed", sql: "scenario", version: 1, estimated: BYTES_B, processed: BYTES_B, approved: true, job: true, errorCode: null },
  { questionFrom: "PII", status: "blocked", sql: null, version: null, estimated: null, processed: null, approved: false, job: false, errorCode: "ACCESS_DENIED" },
  { questionFrom: "ONE", status: "completed", sql: "scenario", version: 1, estimated: 342_016, processed: 342_016, approved: false, job: true, errorCode: null },
  { questionFrom: "C", status: "blocked", sql: "scenario", version: 1, estimated: BYTES_C, processed: null, approved: false, job: false, errorCode: "COST_LIMIT" },
  { questionFrom: "B-REV", status: "completed", sql: "revised", version: 2, estimated: BYTES_B_REV, processed: BYTES_B_REV, approved: false, job: true, errorCode: null },
  { questionFrom: "CLAR", status: "clarification", sql: null, version: null, estimated: null, processed: null, approved: false, job: false, errorCode: null },
  { questionFrom: "FAIL", status: "failed", sql: null, version: null, estimated: null, processed: null, approved: false, job: false, errorCode: "INTERNAL_ERROR" },
  { questionFrom: "EMPTY", status: "completed", sql: "scenario", version: 1, estimated: 0, processed: 0, approved: false, job: true, errorCode: null },
  { questionFrom: "CANCEL", status: "cancelled", sql: "scenario", version: 1, estimated: BYTES_B, processed: null, approved: false, job: false, errorCode: null },
  { questionFrom: "WRITE", status: "blocked", sql: null, version: null, estimated: null, processed: null, approved: false, job: false, errorCode: "ACCESS_DENIED" },
  { questionFrom: "B", status: "awaiting_approval", sql: "scenario", version: 1, estimated: BYTES_B, processed: null, approved: false, job: false, errorCode: null },
];

export const LOG_USERS: { id: string; email: string; role: Role }[] = [
  { id: MOCK_USERS.analyst.id, email: MOCK_USERS.analyst.email, role: "analyst" },
  { id: "u-analyst-02", email: "analyst2@demo", role: "analyst" },
  { id: MOCK_USERS.admin.id, email: MOCK_USERS.admin.email, role: "admin" },
];

/** Mới nhất trước: dòng 0 lúc 2026-12-06T10:00:00Z, mỗi dòng sau lùi 37 phút. */
export function createLogItems(count = MOCK_LOG_COUNT): LogItem[] {
  const start = Date.UTC(2026, 11, 6, 10, 0, 0);
  return Array.from({ length: count }, (_, i): LogItem => {
    const template = LOG_TEMPLATES[i % LOG_TEMPLATES.length];
    const scenario = MOCK_SCENARIOS.find((s) => s.id === template.questionFrom);
    const user = LOG_USERS[i % LOG_USERS.length];
    const flow = scenario?.flow;
    const flowSql = flow && (flow.kind === "sql" || flow.kind === "error") ? flow.sql ?? null : null;
    const sql =
      template.sql === "revised" ? SQL_B_REVISED : template.sql === "scenario" ? flowSql ?? "SELECT 1" : null;
    const n = String(count - i).padStart(4, "0");
    return {
      query_id: `q-log-${n}`,
      step_metrics: template.questionFrom === "A" ? [
        { step: "planner", elapsed_ms: 480, gateway_calls: 1, usage_calls: 1, prompt_tokens: 950, completion_tokens: 62, cached_tokens: 512 },
        { step: "rag", elapsed_ms: 115, gateway_calls: 1, usage_calls: 1, prompt_tokens: 21, completion_tokens: null, cached_tokens: null },
        { step: "sql_generation", elapsed_ms: 1230, gateway_calls: 1, usage_calls: 1, prompt_tokens: 3850, completion_tokens: 158, cached_tokens: 2048 },
        { step: "estimate", elapsed_ms: 301, gateway_calls: 0, usage_calls: 0, prompt_tokens: null, completion_tokens: null, cached_tokens: null },
        { step: "execute", elapsed_ms: 967, gateway_calls: 0, usage_calls: 0, prompt_tokens: null, completion_tokens: null, cached_tokens: null },
        { step: "insight", elapsed_ms: 732, gateway_calls: 1, usage_calls: 1, prompt_tokens: 650, completion_tokens: 104, cached_tokens: 0 },
      ] : undefined,
      conversation_id: `c-log-${String(Math.floor((count - i) / 3)).padStart(4, "0")}`,
      user_id: user.id,
      user_email: user.email,
      role: user.role,
      question: scenario?.question ?? "Câu hỏi mock",
      sql,
      version: template.version,
      estimated_bytes: template.estimated,
      processed_bytes: template.processed,
      status: template.status,
      approved_by: template.approved ? user.id : null,
      approved_by_email: template.approved ? user.email : null,
      job_id: template.job ? `job-mock-${n}` : null,
      error_code: template.errorCode,
      created_at: new Date(start - i * 37 * 60_000).toISOString(),
    };
  });
}
