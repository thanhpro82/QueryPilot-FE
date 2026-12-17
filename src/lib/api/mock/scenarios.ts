/**
 * Kịch bản mock theo file 09 mục 4. SQL chỉ dùng `querypilot-data01.thelook_ecommerce_dw.<bảng>`
 * và tên cột có trong data_model.md; công thức chỉ số theo business_glossary.md.
 * Số liệu kết quả là số GIẢ để thử giao diện, không phải số thật của TheLook.
 * BE #18 (08/12): câu làm rõ theo khuôn "phần đã hiểu → điểm còn thiếu → 2–3 phương án" (nằm trong
 * `clarification_question`); `insight` nêu giả định (QC-10/D-08) hoặc là câu fallback của BE; `chart_spec` có thể null.
 */

import { normalizeText } from "@/lib/text";
import type { ApiErrorDetail, CellValue, QueryResult } from "@/types/api";

export type MockScenarioId =
  | "A"
  | "TS"
  | "ONE"
  | "EMPTY"
  | "CLAR"
  | "CLAR-KY"
  | "CLAR-2"
  | "NO-CHART"
  | "B"
  | "B-REV"
  | "C"
  | "PII"
  | "WRITE"
  | "FAIL"
  | "CANCEL"
  | "EXPIRE";

/** Cách bộ máy mock xử lý một lượt plan. */
export type MockFlow =
  /** analyzing → generating_sql → ready/awaiting_approval/blocked theo ngưỡng byte; execute → completed. */
  | { kind: "sql"; sql: string; estimatedBytes: number; result: QueryResult; revised?: MockRevision }
  /** analyzing → clarification; lượt plan kế tiếp cùng conversation_id → `followUp`. */
  | { kind: "clarification"; question: string; followUp: MockFlow }
  /** analyzing → (generating_sql) → blocked/failed. */
  | {
      kind: "error";
      status: "blocked" | "failed";
      error: ApiErrorDetail;
      afterGeneratingSql: boolean;
      estimatedBytes?: number;
      /**
       * COST_LIMIT: mock tự tạo message theo trần hiện hành của settings và gửi kèm
       * `estimated_bytes` + `max_bytes_billed` (đề xuất BE, TODO(KT-03)).
       */
      costLimit?: boolean;
      /** SQL đã sinh trước khi bị chặn (chỉ ghi nhật ký Admin, không gửi trong snapshot). */
      sql?: string;
    };

/** Kết quả dùng khi SQL đã được sửa (revise) có lọc `created_ym`. */
export interface MockRevision {
  sql: string;
  estimatedBytes: number;
  result: QueryResult;
}

/** Thao tác trang /dev/mocks tự làm sau khi chạy câu hỏi, để xem nhanh kịch bản. */
export type MockAutoAction = "none" | "approve" | "revise" | "cancel";

export interface MockScenario {
  id: MockScenarioId;
  title: string;
  question: string;
  /** Từ khóa (đã bỏ dấu, chữ thường) để chọn kịch bản từ câu hỏi. */
  keywords: string[];
  /** Chuỗi trạng thái mong đợi (để đối chiếu khi xem trên trang dev). */
  expected: string;
  flow: MockFlow;
  /** Trang dev dùng để minh họa B-REV, CANCEL. */
  devAction: MockAutoAction;
  /** Thời gian chờ duyệt trước khi tự hết hạn (ms). Mặc định 15 phút theo G-02. */
  approvalTtlMs?: number;
}

const T = (table: string) => `\`querypilot-data01.thelook_ecommerce_dw.${table}\``;

// ---------------------------------------------------------------------------
// Dữ liệu kết quả giả (tất định, không ngẫu nhiên để ảnh chụp ổn định)
// ---------------------------------------------------------------------------

/** 26 danh mục của products.category (TheLook). */
const CATEGORIES = [
  "Outerwear & Coats", "Jeans", "Sweaters", "Suits & Sport Coats", "Fashion Hoodies & Sweatshirts",
  "Swim", "Sleep & Lounge", "Tops & Tees", "Shorts", "Active", "Pants", "Accessories", "Dresses",
  "Intimates", "Blazers & Jackets", "Skirts", "Maternity", "Plus", "Underwear", "Socks",
  "Leggings", "Suits", "Pants & Capris", "Jumpsuits & Rompers", "Socks & Hosiery", "Clothing Sets",
];

function buildRevenueByCategory(): QueryResult {
  const base = CATEGORIES.map((category, i) => {
    const revenue = Math.round((182_000 - i * 6_650 + ((i * 37) % 11) * 410) * 100 + 78) / 100;
    const orders = Math.round(revenue / (61 + (i % 7) * 4.5));
    return { category, revenue, orders };
  });
  const total = base.reduce((sum, r) => sum + r.revenue, 0);
  const rows: Record<string, CellValue>[] = base.map((r) => ({
    category: r.category,
    // Decimal trả dạng chuỗi theo api_spec → thử đường đi `number | string` của format.
    net_revenue: r.revenue.toFixed(2),
    order_count: r.orders,
    revenue_share_pct: Math.round((r.revenue / total) * 1000) / 10,
  }));
  const top = base[0];
  return {
    columns: ["category", "net_revenue", "order_count", "revenue_share_pct"],
    rows,
    chart_spec: { type: "bar", x: "category", y: "net_revenue" },
    insight:
      `Quý 3/2025, "${top.category}" dẫn đầu doanh thu thuần với khoảng $${Math.round(top.revenue).toLocaleString("en-US")}. ` +
      "Giả định: doanh thu thuần tính bằng USD, đã loại sản phẩm bị hủy và hoàn trả (M01), kỳ quý 3/2025 (tháng 7–9). (Số liệu mock)",
  };
}

function buildMonthlyRevenue(): QueryResult {
  const rows: Record<string, CellValue>[] = Array.from({ length: 12 }, (_, i) => ({
    month: `2025-${String(i + 1).padStart(2, "0")}`,
    net_revenue: Math.round((215_000 + i * 18_400 + (i % 3) * 9_250) * 100) / 100,
    order_count: 3_120 + i * 240 + (i % 4) * 55,
  }));
  return {
    columns: ["month", "net_revenue", "order_count"],
    rows,
    chart_spec: { type: "line", x: "month", y: "net_revenue" },
    insight:
      "Doanh thu thuần năm 2025 tăng đều qua các tháng, cao nhất vào tháng 12. " +
      "Giả định: doanh thu thuần tính bằng USD, đã loại sản phẩm bị hủy và hoàn trả (M01), nhóm theo tháng tạo đơn. (Số liệu mock)",
  };
}

const TRAFFIC_SOURCES = ["Email", "Adwords", "Facebook", "YouTube", "Organic"];

function buildFunnel(scale: number, period: string): QueryResult {
  const rows: Record<string, CellValue>[] = TRAFFIC_SOURCES.map((source, i) => {
    const sessions = Math.round((310_000 - i * 52_000) * scale);
    const product = Math.round(sessions * (0.78 - i * 0.02));
    const cart = Math.round(product * (0.41 - i * 0.015));
    const purchase = Math.round(cart * (0.52 - i * 0.03));
    return {
      traffic_source: source,
      sessions,
      product_sessions: product,
      cart_sessions: cart,
      purchase_sessions: purchase,
      conversion_rate_pct: Math.round((purchase / sessions) * 1000) / 10,
    };
  });
  return {
    columns: ["traffic_source", "sessions", "product_sessions", "cart_sessions", "purchase_sessions", "conversion_rate_pct"],
    rows,
    chart_spec: { type: "bar", x: "traffic_source", y: "conversion_rate_pct" },
    insight:
      `Phễu chuyển đổi web ${period}: nguồn "Email" có tỷ lệ chuyển đổi phiên cao nhất. ` +
      "Giả định: tỷ lệ chuyển đổi tính theo phiên có sự kiện mua trên tổng số phiên (M27, M28). (Số liệu mock)",
  };
}

function buildRevenueByCountry(): QueryResult {
  const countries = ["China", "United States", "Brasil", "South Korea", "France", "United Kingdom", "Germany", "Spain", "Japan"];
  const rows: Record<string, CellValue>[] = countries.map((country, i) => ({
    country,
    net_revenue: (Math.round((1_420_000 / (i + 1.4)) * 100) / 100).toFixed(2),
  }));
  return {
    columns: ["country", "net_revenue"],
    rows,
    chart_spec: { type: "bar", x: "country", y: "net_revenue" },
    insight:
      "Năm 2026, khách hàng ở China đóng góp doanh thu thuần cao nhất. " +
      "Giả định: doanh thu thuần tính bằng USD, đã loại sản phẩm bị hủy và hoàn trả (M01), chia theo quốc gia của khách hàng. (Số liệu mock)",
  };
}

// ---------------------------------------------------------------------------
// SQL mẫu
// ---------------------------------------------------------------------------

const SQL_A = `SELECT
  p.category,
  ROUND(SUM(oi.sale_price), 2) AS net_revenue,
  COUNT(DISTINCT oi.order_id) AS order_count,
  ROUND(100 * SUM(oi.sale_price) / SUM(SUM(oi.sale_price)) OVER (), 1) AS revenue_share_pct
FROM ${T("order_items")} AS oi
JOIN ${T("products")} AS p ON oi.product_id = p.id
WHERE oi.created_ym BETWEEN 202507 AND 202509
  AND oi.status NOT IN ('Cancelled', 'Returned')
GROUP BY p.category
ORDER BY net_revenue DESC`;

const SQL_TS = `SELECT
  FORMAT_TIMESTAMP('%Y-%m', oi.created_at) AS month,
  ROUND(SUM(oi.sale_price), 2) AS net_revenue,
  COUNT(DISTINCT oi.order_id) AS order_count
FROM ${T("order_items")} AS oi
WHERE oi.created_ym BETWEEN 202501 AND 202512
  AND oi.status NOT IN ('Cancelled', 'Returned')
GROUP BY month
ORDER BY month`;

const SQL_ONE = `SELECT ROUND(SUM(oi.sale_price), 2) AS gmv
FROM ${T("order_items")} AS oi
WHERE oi.created_ym = 202509
  AND oi.status != 'Cancelled'`;

const SQL_EMPTY = `SELECT ROUND(SUM(oi.sale_price), 2) AS net_revenue
FROM ${T("order_items")} AS oi
WHERE oi.created_ym BETWEEN 201801 AND 201812
  AND oi.status NOT IN ('Cancelled', 'Returned')`;

const funnelSql = (filter: string) => `SELECT
  e.traffic_source,
  COUNT(DISTINCT e.session_id) AS sessions,
  COUNT(DISTINCT IF(e.event_type = 'product', e.session_id, NULL)) AS product_sessions,
  COUNT(DISTINCT IF(e.event_type = 'cart', e.session_id, NULL)) AS cart_sessions,
  COUNT(DISTINCT IF(e.event_type = 'purchase', e.session_id, NULL)) AS purchase_sessions,
  ROUND(100 * SAFE_DIVIDE(
    COUNT(DISTINCT IF(e.event_type = 'purchase', e.session_id, NULL)),
    COUNT(DISTINCT e.session_id)), 1) AS conversion_rate_pct
FROM ${T("events")} AS e${filter}
GROUP BY e.traffic_source
ORDER BY sessions DESC`;

/** SQL Hân/Analyst sửa ở bước B-REV: lọc 1 tháng để giảm dung lượng quét. */
export const SQL_B_REVISED = funnelSql("\nWHERE e.created_ym = 202509");

const SQL_C = `SELECT
  e.traffic_source,
  e.event_type,
  e.browser,
  e.city,
  e.state,
  COUNT(DISTINCT e.session_id) AS sessions,
  COUNT(*) AS events
FROM ${T("events")} AS e
GROUP BY e.traffic_source, e.event_type, e.browser, e.city, e.state`;

const SQL_VALID_ORDERS = `SELECT COUNT(DISTINCT o.order_id) AS valid_orders
FROM ${T("orders")} AS o
WHERE o.created_ym BETWEEN 202601 AND 202612
  AND o.status NOT IN ('Cancelled', 'Returned')`;

const SQL_COUNTRY = `SELECT
  u.country,
  ROUND(SUM(oi.sale_price), 2) AS net_revenue
FROM ${T("order_items")} AS oi
JOIN ${T("users")} AS u ON oi.user_id = u.id
WHERE oi.created_ym BETWEEN 202601 AND 202612
  AND oi.status NOT IN ('Cancelled', 'Returned')
GROUP BY u.country
ORDER BY net_revenue DESC`;

/** NO-CHART: 2 cột chữ, không có cột số → BE trả chart_spec null (result_presentation.build_chart_spec). */
const SQL_NO_CHART = `SELECT DISTINCT
  p.department,
  p.category
FROM ${T("products")} AS p
WHERE p.department = 'Women'
ORDER BY p.category
LIMIT 7`;

const NO_CHART_RESULT: QueryResult = {
  columns: ["department", "category"],
  rows: ["Accessories", "Active", "Blazers & Jackets", "Dresses", "Intimates", "Jeans", "Leggings"].map((category) => ({
    department: "Women",
    category,
  })),
  chart_spec: null,
  // Đúng câu fallback_insight() của BE khi LLM lỗi và không có chart_spec (nhiều dòng).
  insight: "Truy vấn trả về 7 dòng.",
};

// ---------------------------------------------------------------------------
// Số byte (data_model.md §4.2 và file 09)
// ---------------------------------------------------------------------------

export const BYTES_A = 1_026_181; // ≈ 1.002,13 KB (Case A)
export const BYTES_B = 133_245_462; // ≈ 127,07 MiB (file 09; BA ghi ≈ 145,5 MiB — cùng khoảng 50–200 MiB)
export const BYTES_B_REV = 11_102_208; // ≈ 10,59 MiB sau khi lọc 1 tháng (giả định mock)
export const BYTES_C = 245_414_620; // ≈ 234,05 MiB (Case C, đo 05/12/2026)

const FLOW_B: MockFlow = {
  kind: "sql",
  sql: funnelSql(""),
  estimatedBytes: BYTES_B,
  result: buildFunnel(1, "từ trước đến nay"),
  revised: { sql: SQL_B_REVISED, estimatedBytes: BYTES_B_REV, result: buildFunnel(0.042, "tháng 9/2025") },
};

const EMPTY_RESULT: QueryResult = {
  columns: ["net_revenue"],
  rows: [],
  chart_spec: null,
  insight: "Không có dữ liệu cho kỳ đã chọn (năm 2018). Dữ liệu hiện có từ năm 2019. (Mock)",
};

// ---------------------------------------------------------------------------
// Danh sách kịch bản (thứ tự = thứ tự ưu tiên khi so từ khóa)
// ---------------------------------------------------------------------------

export const MOCK_SCENARIOS: readonly MockScenario[] = [
  {
    id: "PII",
    title: "Hỏi thông tin cá nhân",
    question: "Cho tôi email của 10 khách mua nhiều nhất",
    keywords: ["email", "dia chi", "ip", "so dien thoai"],
    expected: "analyzing → blocked (ACCESS_DENIED, trước dry-run, không có estimated_bytes)",
    flow: {
      kind: "error",
      status: "blocked",
      error: { code: "ACCESS_DENIED", message: "Bạn không có quyền xem thông tin cá nhân của khách hàng." },
      afterGeneratingSql: false,
    },
    devAction: "none",
  },
  {
    id: "WRITE",
    title: "Yêu cầu ghi dữ liệu (O-01)",
    question: "Xóa các đơn hàng bị hủy",
    keywords: ["xoa", "sua du lieu", "cap nhat", "them moi", "delete", "update", "insert", "drop"],
    expected: "analyzing → blocked (ACCESS_DENIED, trước dry-run)",
    flow: {
      kind: "error",
      status: "blocked",
      error: {
        code: "ACCESS_DENIED",
        message: "QueryPilot chỉ hỗ trợ đọc và phân tích dữ liệu, không thể thêm, sửa hoặc xóa.",
      },
      afterGeneratingSql: false,
    },
    devAction: "none",
  },
  {
    id: "C",
    title: "Vượt trần quét (Case C)",
    question: "Thống kê số phiên, số sự kiện theo nguồn, loại, trình duyệt, thành phố/bang từ trước đến nay",
    keywords: ["trinh duyet", "thanh pho/bang", "so su kien"],
    expected:
      "analyzing → generating_sql → blocked (COST_LIMIT, kèm estimated_bytes = 245414620 và max_bytes_billed theo settings — đề xuất BE KT-03)",
    flow: {
      kind: "error",
      status: "blocked",
      // message được mock tạo lại theo trần hiện hành (Admin đổi được), không ghi cứng 200 MiB.
      error: { code: "COST_LIMIT", message: "Truy vấn vượt giới hạn dung lượng quét cho phép." },
      afterGeneratingSql: true,
      // TODO(KT-03): đề xuất BE; mock gửi cả estimated_bytes và max_bytes_billed để thử nhánh "có số liệu".
      estimatedBytes: BYTES_C,
      costLimit: true,
      sql: SQL_C,
    },
    devAction: "none",
  },
  {
    id: "EXPIRE",
    title: "Thẻ duyệt hết hạn",
    question: "Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử hết hạn duyệt)",
    keywords: ["het han"],
    expected:
      "analyzing → generating_sql → awaiting_approval → (sau 20 giây) cancelled · hiện \"Lượt đã kết thúc.\"; bấm Xác nhận sau 20 giây → 409 STALE_PLAN rồi tải lại snapshot",
    flow: FLOW_B,
    devAction: "none",
    // Mock rút ngắn còn 20 giây để thử; thật là 15 phút (G-02). TODO(KT-05): lý do hết hạn chờ BE #18.
    approvalTtlMs: 20_000,
  },
  {
    id: "CANCEL",
    title: "Hủy khi đang chờ duyệt",
    question: "Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử hủy)",
    keywords: ["thu huy"],
    expected: "analyzing → generating_sql → awaiting_approval → cancel → cancelled · hiện \"Bạn đã hủy truy vấn này.\"",
    flow: FLOW_B,
    devAction: "cancel",
  },
  {
    id: "B-REV",
    title: "Sửa SQL của B (lọc 1 tháng)",
    question: "Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay (thử sửa SQL)",
    keywords: ["thu sua sql"],
    expected: "awaiting_approval v1 → revise → analyzing → generating_sql → ready v2 (≈ 10,59 MiB) → executing → completed",
    flow: FLOW_B,
    devAction: "revise",
  },
  {
    id: "B",
    title: "Cần duyệt HITL (Case B)",
    question: "Phễu chuyển đổi web theo nguồn truy cập từ trước đến nay",
    keywords: ["pheu", "funnel"],
    expected:
      "analyzing → generating_sql → awaiting_approval (v1, 133245462 byte, requires_approval) → execute approved:true → executing → completed",
    flow: FLOW_B,
    devAction: "approve",
  },
  {
    id: "CLAR",
    title: "Cần làm rõ",
    question: "Doanh thu theo khu vực",
    keywords: ["khu vuc"],
    expected:
      "analyzing → clarification (1–2 câu + 3 phương án nằm trong câu, không hỏi kỳ → không có chip, tự gõ câu trả lời) → lượt mới cùng conversation_id → … → completed",
    flow: {
      kind: "clarification",
      // TODO(KT-20): BE hiện chỉ cho 4 bảng (orders, order_items, products, events) → followUp theo users.country
      // chưa chạy được ở real. Đề xuất, không chặn demo.
      question:
        "Mình hiểu bạn muốn xem doanh thu thuần chia theo khu vực, nhưng chưa rõ “khu vực” là gì. " +
        "Bạn muốn xem theo quốc gia của khách hàng, theo bang/tỉnh của khách hàng, hay theo kho phân phối?",
      followUp: { kind: "sql", sql: SQL_COUNTRY, estimatedBytes: 2_310_144, result: buildRevenueByCountry() },
    },
    devAction: "none",
  },
  {
    id: "CLAR-KY",
    title: "Làm rõ kỳ báo cáo (chip kỳ)",
    question: "Số đơn hợp lệ là bao nhiêu?",
    keywords: ["don hop le"],
    expected:
      "analyzing → clarification (hỏi kỳ báo cáo → hiện chip Tháng này · Quý này · Năm nay · Từ trước đến nay) → chip/ô nhập → … → completed (1 dòng). Mock trả cùng kết quả cho mọi kỳ.",
    flow: {
      kind: "clarification",
      question:
        "Mình hiểu bạn muốn đếm số đơn hợp lệ (đã loại đơn hủy và hoàn trả), nhưng chưa rõ khoảng thời gian nào. " +
        "Bạn muốn xem tháng này, quý này hay năm nay?",
      followUp: {
        kind: "sql",
        sql: SQL_VALID_ORDERS,
        estimatedBytes: 1_572_864,
        result: {
          columns: ["valid_orders"],
          rows: [{ valid_orders: 48_215 }],
          chart_spec: null,
          insight:
            "Kỳ đã chọn có khoảng 48.215 đơn hợp lệ. " +
            "Giả định: đơn hợp lệ là đơn không ở trạng thái hủy hoặc hoàn trả (M05), tính theo ngày tạo đơn. (Số liệu mock)",
        },
      },
    },
    devAction: "none",
  },
  {
    id: "CLAR-2",
    title: "Hỏi lại 2 vòng rồi bị chặn",
    question: "Tình hình bán hàng thế nào?",
    keywords: ["tinh hinh"],
    expected:
      "analyzing → clarification (vòng 1) → trả lời → analyzing → clarification (vòng 2) → trả lời → analyzing → blocked (INVALID_REQUEST; error.message là kết luận BE đã hiểu + phương án, FE thêm gợi ý nêu rõ chỉ số/thời gian/nhóm, không có nút chạy). Mock không đọc nội dung câu trả lời; FE không tự đếm vòng.",
    flow: {
      kind: "clarification",
      question:
        "Mình hiểu bạn muốn xem tình hình bán hàng, nhưng chưa rõ chỉ số cần xem. " +
        "Bạn muốn xem doanh thu thuần, số đơn hợp lệ hay tỷ lệ hoàn trả?",
      followUp: {
        kind: "clarification",
        question:
          "Mình vẫn chưa xác định được một chỉ số cụ thể. " +
          "Bạn có thể chọn: doanh thu thuần theo tháng, số đơn hợp lệ theo danh mục, hoặc tỷ lệ hoàn trả theo ngành hàng.",
        followUp: {
          kind: "error",
          status: "blocked",
          error: {
            code: "INVALID_REQUEST",
            message:
              "Mình hiểu bạn muốn xem tổng quan bán hàng nhưng chưa xác định được chỉ số cần tính. " +
              "Bạn có thể hỏi: “Doanh thu thuần từng tháng năm 2025”, “Số đơn hợp lệ quý này” hoặc “Tỷ lệ hoàn trả theo danh mục năm nay”.",
          },
          afterGeneratingSql: false,
        },
      },
    },
    devAction: "none",
  },
  {
    id: "EMPTY",
    title: "Kết quả rỗng",
    question: "Doanh thu năm 2018",
    keywords: ["2018"],
    expected: "… → ready → executing → completed (rows rỗng, chart_spec null)",
    flow: { kind: "sql", sql: SQL_EMPTY, estimatedBytes: 0, result: EMPTY_RESULT },
    devAction: "none",
  },
  {
    id: "ONE",
    title: "Một con số",
    question: "GMV tháng 9/2025",
    keywords: ["gmv"],
    expected: "… → ready → executing → completed (1 dòng, chart_spec null)",
    flow: {
      kind: "sql",
      sql: SQL_ONE,
      estimatedBytes: 342_016,
      result: {
        columns: ["gmv"],
        rows: [{ gmv: "1284567.43" }],
        chart_spec: null,
        insight: "GMV tháng 9/2025 khoảng $1,284,567.43, đã loại sản phẩm bị hủy (M02). (Số liệu mock)",
      },
    },
    devAction: "none",
  },
  {
    id: "TS",
    title: "Chuỗi thời gian",
    question: "Doanh thu từng tháng năm 2025",
    keywords: ["tung thang", "theo thang"],
    expected: "… → ready → executing → completed (biểu đồ line, 12 dòng)",
    flow: { kind: "sql", sql: SQL_TS, estimatedBytes: 4_087_552, result: buildMonthlyRevenue() },
    devAction: "none",
  },
  {
    id: "FAIL",
    title: "Lỗi dịch vụ",
    question: "Giả lập lỗi dịch vụ",
    keywords: ["loi dich vu"],
    expected: "analyzing → generating_sql → failed (INTERNAL_ERROR)",
    flow: {
      kind: "error",
      status: "failed",
      error: { code: "INTERNAL_ERROR", message: "Hệ thống gặp lỗi khi xử lý, vui lòng thử lại." },
      afterGeneratingSql: true,
    },
    devAction: "none",
  },
  {
    id: "NO-CHART",
    title: "Không vẽ biểu đồ (chart_spec null)",
    question: "Danh sách danh mục sản phẩm của ngành hàng nữ",
    keywords: ["danh sach"],
    expected:
      "… → ready → executing → completed (7 dòng, không có cột số → chart_spec null → chỉ hiện bảng, không báo lỗi; insight dạng fallback của BE)",
    flow: { kind: "sql", sql: SQL_NO_CHART, estimatedBytes: 524_288, result: NO_CHART_RESULT },
    devAction: "none",
  },
  {
    id: "A",
    title: "Doanh thu theo danh mục (Case A)",
    question: "Doanh thu quý 3/2025 theo danh mục sản phẩm?",
    keywords: ["danh muc"],
    expected: "analyzing → generating_sql → ready (≈ 0,98 MiB) → executing → completed (bar, 26 dòng)",
    flow: { kind: "sql", sql: SQL_A, estimatedBytes: BYTES_A, result: buildRevenueByCategory() },
    devAction: "none",
  },
];

const DEFAULT_SCENARIO_ID: MockScenarioId = "A";

export function getScenario(id: MockScenarioId): MockScenario {
  const found = MOCK_SCENARIOS.find((s) => s.id === id);
  if (!found) throw new Error(`Không có kịch bản mock ${id}`);
  return found;
}

/**
 * Chọn kịch bản: (1) gõ đúng mã (vd "B-REV"), (2) trùng câu hỏi mẫu,
 * (3) chứa từ khóa, (4) không khớp → A.
 */
export function matchScenario(question: string): MockScenario {
  const q = normalizeText(question);
  const byId = MOCK_SCENARIOS.find((s) => normalizeText(s.id) === q);
  if (byId) return byId;
  const exact = MOCK_SCENARIOS.find((s) => normalizeText(s.question) === q);
  if (exact) return exact;
  const byKeyword = MOCK_SCENARIOS.find((s) =>
    s.keywords.some((k) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(k)}($|[^a-z0-9])`).test(q)),
  );
  return byKeyword ?? getScenario(DEFAULT_SCENARIO_ID);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
