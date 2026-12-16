/**
 * Dữ liệu mock cho màn Duyệt mẫu AI (FE #16, BE #60), theo JSON minh họa trong api_spec.md
 * mục "Duyệt ví dụ SQL từ phản hồi". SQL chỉ dùng bảng `querypilot-data01.thelook_ecommerce_dw.*`
 * và tuân thủ business_glossary (doanh thu thuần loại Cancelled + Returned, top N dùng RANK).
 */

import type { FewShotItem } from "@/types/api";

const T = (table: string) => `\`querypilot-data01.thelook_ecommerce_dw.${table}\``;

/** Ngày giờ cố định (UTC) để danh sách có thứ tự ổn định giữa các lần tải. */
const at = (day: number, hour: number) => new Date(Date.UTC(2026, 11, day, hour)).toISOString();

export function createFewShotItems(): FewShotItem[] {
  return [
    {
      id: "00000000-0000-4000-8000-000000000061",
      original_question: "Thế còn tháng 9 thì sao?",
      question_vi: "Tháng 9 năm 2025 có bao nhiêu đơn hàng?",
      sql_query: `SELECT COUNT(DISTINCT order_id) AS so_don_hang\nFROM ${T("orders")}\nWHERE created_ym = 202509`,
      source: "feedback",
      status: "pending",
      is_verified: false,
      created_by_email: "analyst@demo",
      feedback_withdrawn: false,
      similar_example: { question_vi: "Tháng 8 năm 2025 có bao nhiêu đơn hàng?", score: 0.89 },
      sample_rows: [{ so_don_hang: 16842 }],
      approved_by: null,
      updated_at: at(14, 9),
    },
    {
      id: "00000000-0000-4000-8000-000000000062",
      original_question: "Doanh thu thuần theo danh mục quý 3/2025",
      question_vi: "Doanh thu thuần theo danh mục sản phẩm trong quý 3 năm 2025",
      sql_query: [
        "SELECT oi.product_category AS danh_muc,",
        "  ROUND(SUM(oi.sale_price), 2) AS doanh_thu_thuan_usd",
        `FROM ${T("order_items")} AS oi`,
        "WHERE oi.created_ym BETWEEN 202507 AND 202509",
        "  AND oi.status NOT IN ('Cancelled', 'Returned')",
        "GROUP BY danh_muc",
        "ORDER BY doanh_thu_thuan_usd DESC",
      ].join("\n"),
      source: "feedback",
      status: "pending",
      is_verified: false,
      created_by_email: "analyst@demo",
      feedback_withdrawn: true,
      similar_example: null,
      sample_rows: [
        { danh_muc: "Outerwear & Coats", doanh_thu_thuan_usd: 412530.18 },
        { danh_muc: "Jeans", doanh_thu_thuan_usd: 365102.4 },
        { danh_muc: "Sweaters", doanh_thu_thuan_usd: 254880.75 },
      ],
      approved_by: null,
      updated_at: at(14, 8),
    },
    {
      id: "00000000-0000-4000-8000-000000000063",
      original_question: null,
      question_vi: "Top 5 thương hiệu có doanh thu thuần cao nhất năm 2025",
      sql_query: [
        "SELECT thuong_hieu, doanh_thu_thuan_usd",
        "FROM (",
        "  SELECT oi.product_brand AS thuong_hieu,",
        "    ROUND(SUM(oi.sale_price), 2) AS doanh_thu_thuan_usd,",
        "    RANK() OVER (ORDER BY SUM(oi.sale_price) DESC) AS hang",
        `  FROM ${T("order_items")} AS oi`,
        "  WHERE oi.created_ym BETWEEN 202501 AND 202512",
        "    AND oi.status NOT IN ('Cancelled', 'Returned')",
        "  GROUP BY thuong_hieu",
        ")",
        "WHERE hang <= 5",
        "ORDER BY doanh_thu_thuan_usd DESC",
      ].join("\n"),
      source: "feedback",
      status: "approved",
      is_verified: true,
      created_by_email: "analyst@demo",
      feedback_withdrawn: false,
      similar_example: { question_vi: "Top 5 sản phẩm bán chạy nhất năm 2025", score: 0.71 },
      sample_rows: [
        { thuong_hieu: "Calvin Klein", doanh_thu_thuan_usd: 98213.5 },
        { thuong_hieu: "Diesel", doanh_thu_thuan_usd: 90120.32 },
      ],
      approved_by: "u-admin",
      updated_at: at(13, 15),
    },
    {
      id: "00000000-0000-4000-8000-000000000064",
      original_question: null,
      question_vi: "Doanh thu thuần theo tháng năm 2025",
      sql_query: [
        "SELECT oi.created_ym AS thang,",
        "  ROUND(SUM(oi.sale_price), 2) AS doanh_thu_thuan_usd",
        `FROM ${T("order_items")} AS oi`,
        "WHERE oi.created_ym BETWEEN 202501 AND 202512",
        "  AND oi.status NOT IN ('Cancelled', 'Returned')",
        "GROUP BY thang",
        "ORDER BY thang",
      ].join("\n"),
      source: "curated",
      status: "approved",
      is_verified: true,
      created_by_email: null,
      feedback_withdrawn: false,
      similar_example: null,
      sample_rows: [],
      approved_by: null,
      updated_at: at(13, 10),
    },
    {
      id: "00000000-0000-4000-8000-000000000065",
      original_question: "đơn bị hủy nhiều nhất ở đâu",
      question_vi: "Tỷ lệ hủy đơn theo quốc gia của khách hàng năm 2025",
      sql_query: [
        "SELECT u.country AS quoc_gia,",
        "  ROUND(SAFE_DIVIDE(COUNT(DISTINCT IF(o.status = 'Cancelled', o.order_id, NULL)), COUNT(DISTINCT o.order_id)) * 100, 2) AS ty_le_huy_pct",
        `FROM ${T("orders")} AS o`,
        `JOIN ${T("users")} AS u ON u.id = o.user_id`,
        "WHERE o.created_ym BETWEEN 202501 AND 202512",
        "GROUP BY quoc_gia",
        "ORDER BY ty_le_huy_pct DESC",
      ].join("\n"),
      source: "feedback",
      status: "disabled",
      is_verified: false,
      created_by_email: "analyst@demo",
      feedback_withdrawn: false,
      similar_example: { question_vi: "Tỷ lệ hủy đơn theo tháng năm 2025", score: 0.64 },
      sample_rows: [{ quoc_gia: "China", ty_le_huy_pct: 15.12 }],
      approved_by: "u-admin",
      updated_at: at(12, 11),
    },
  ];
}
